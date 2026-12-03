import { describe, expect, it } from "vitest";

import type { Proposal } from "@/domain/decision";
import { evaluatePolicy, POLICY_CHECK_IDS } from "@/domain/policy";
import type { Mandate, PortfolioSnapshot } from "@/domain/types";

const now = new Date("2026-10-17T12:10:00.000Z");
const snapshot: PortfolioSnapshot = {
  fetchedAt: "2026-10-17T12:00:00.000Z",
  sourceSyncedAt: null,
  cashCents: 100_000,
  positions: [{ ticker: "AAPL", quantity: "10", priceCents: 10_000 }],
};
const mandate: Mandate = {
  maxPositionPct: 75,
  minCashReservePct: 25,
  maxOrderNotionalCents: 50_000,
  excludedTickers: [],
  allowedActions: ["buy", "sell"],
};
const proposal: Proposal = {
  action: "buy",
  ticker: "AAPL",
  suggestedNotional: 500,
  rationale: "Bounded proposal.",
  evidenceFor: [],
  evidenceAgainst: [],
  uncertainty: "Future prices are unknown.",
  missingInfo: [],
  alternativesConsidered: ["Do nothing"],
};

function run(
  overrides: {
    proposal?: Proposal;
    snapshot?: PortfolioSnapshot;
    mandate?: Mandate;
    now?: Date;
    quotedPrice?: { ticker: string; priceCents: number; asOf?: string };
  } = {},
) {
  return evaluatePolicy({
    proposal: overrides.proposal ?? proposal,
    snapshot: overrides.snapshot ?? snapshot,
    mandate: overrides.mandate ?? mandate,
    now: overrides.now ?? now,
    freshnessMinutes: 15,
    quotedPrice: overrides.quotedPrice,
  });
}

function failed(result: ReturnType<typeof run>, id: string): boolean {
  return result.checks.find((item) => item.id === id)?.passed === false;
}

describe("policy engine", () => {
  it("blocks outdated research prices even when the portfolio was just refreshed", () => {
    const result = run({
      quotedPrice: {
        ticker: "AAPL",
        priceCents: 10_000,
        asOf: "2020-01-01T00:00:00Z",
      },
    });
    expect(failed(result, "data_freshness")).toBe(true);
  });
  it("checks the entered price rather than silently substituting a holding price", () => {
    expect(
      run({ quotedPrice: { ticker: "AAPL", priceCents: 20_000 } }).trade
        ?.quantity,
    ).toBe("2.50000000");
  });
  it("checks a newly researched ticker using its supplied USD quote", () => {
    const result = run({
      proposal: { ...proposal, ticker: "XLE" },
      quotedPrice: { ticker: "XLE", priceCents: 5_000 },
    });
    expect(result.outcome).toBe("allowed");
    expect(result.trade?.quantity).toBe("10.00000000");
  });
  it("rejects invalid prices and never borrows another ticker's quote", () => {
    for (const quote of [
      { ticker: "XLE", priceCents: NaN },
      { ticker: "OTHER", priceCents: 5000 },
    ]) {
      const result = run({
        proposal: { ...proposal, ticker: "XLE" },
        quotedPrice: quote,
      });
      expect(result.outcome).toBe("blocked");
      expect(result.trade).toBeNull();
    }
  });
  it("runs every check and allows exact cap boundaries", () => {
    const result = run();

    expect(result.checks.map((item) => item.id)).toEqual(POLICY_CHECK_IDS);
    expect(result.outcome).toBe("allowed");
  });

  it("blocks an action not permitted by the mandate", () => {
    const result = run({
      mandate: { ...mandate, allowedActions: ["sell"] },
    });
    expect(failed(result, "action_permitted")).toBe(true);
  });

  it("blocks excluded tickers", () => {
    const result = run({ mandate: { ...mandate, excludedTickers: ["AAPL"] } });
    expect(failed(result, "ticker_not_excluded")).toBe(true);
  });

  it("records disabled optional guardrails without blocking a trade", () => {
    const result = run({
      mandate: {
        ...mandate,
        enabledRules: {
          exposure: true,
          cash: true,
          order: true,
          restricted: false,
        },
        excludedTickers: ["AAPL"],
      },
    });
    expect(result.outcome).toBe("allowed");
    expect(
      result.checks.find((item) => item.id === "ticker_not_excluded"),
    ).toMatchObject({ passed: true, status: "not_run" });
  });

  it("blocks unresolved sell instruments", () => {
    const result = run({
      proposal: { ...proposal, action: "sell", ticker: "MSFT" },
    });
    expect(failed(result, "instrument_known")).toBe(true);
  });

  it("allows exactly the order limit and blocks one cent over", () => {
    expect(run().checks.find((item) => item.id === "order_size")?.passed).toBe(
      true,
    );
    const result = run({
      proposal: { ...proposal, suggestedNotional: 500.01 },
    });
    expect(failed(result, "order_size")).toBe(true);
  });

  it("blocks buys without enough cash", () => {
    const result = run({
      snapshot: { ...snapshot, cashCents: 49_999 },
      mandate: { ...mandate, maxPositionPct: 100, minCashReservePct: 0 },
    });
    expect(failed(result, "sufficient_cash")).toBe(true);
  });

  it("blocks sells without enough shares", () => {
    const result = run({
      proposal: { ...proposal, action: "sell", suggestedNotional: 1_000.01 },
      mandate: { ...mandate, maxOrderNotionalCents: 200_000 },
    });
    expect(failed(result, "sufficient_shares")).toBe(true);
  });

  it("blocks a post-trade position over the cap", () => {
    const result = run({ mandate: { ...mandate, maxPositionPct: 74.99 } });
    expect(failed(result, "position_cap")).toBe(true);
  });

  it("blocks a cash reserve below the minimum", () => {
    const result = run({
      mandate: { ...mandate, minCashReservePct: 25.01 },
    });
    expect(failed(result, "cash_reserve")).toBe(true);
  });

  it("blocks stale data", () => {
    const result = run({ now: new Date("2026-10-17T12:15:00.001Z") });
    expect(failed(result, "data_freshness")).toBe(true);
  });

  it("fails closed when required data is missing", () => {
    const result = run({ snapshot: { ...snapshot, cashCents: null } });
    expect(result.outcome).toBe("blocked");
    expect(failed(result, "data_complete")).toBe(true);
  });

  it("records hold decisions while skipping trade-only checks", () => {
    const result = run({
      proposal: {
        ...proposal,
        action: "hold",
        ticker: null,
        suggestedNotional: null,
      },
    });
    expect(result.outcome).toBe("allowed");
    expect(result.trade).toBeNull();
  });
});
