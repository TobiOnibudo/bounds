import { describe, expect, it } from "vitest";
import { suggestionConstraints } from "@/domain/suggestion-constraints";
import type { MarketResearch } from "@/domain/research";
import type { Mandate, PortfolioSnapshot } from "@/domain/types";
import { evaluatePolicy } from "@/domain/policy";

const now = new Date("2026-12-03T15:00:00Z");
const snapshot: PortfolioSnapshot = {
  fetchedAt: now.toISOString(),
  sourceSyncedAt: null,
  cashCents: 500_000,
  positions: [{ ticker: "SPY", quantity: "50", priceCents: 10_000 }],
};
const mandate: Mandate = {
  maxOrderNotionalCents: 100_000,
  maxPositionPct: 25,
  minCashReservePct: 10,
  allowedActions: ["buy", "sell"],
  excludedTickers: [],
};
const research: MarketResearch = {
  sector: "Technology",
  question: "Best stock to buy?",
  checkedAt: now.toISOString(),
  status: "available",
  findings: [],
  prices: [
    {
      ticker: "MSFT",
      priceCents: 20_000,
      asOf: now.toISOString(),
      currency: "USD",
    },
    {
      ticker: "XLK",
      priceCents: 10_000,
      asOf: now.toISOString(),
      currency: "USD",
    },
  ],
  candidates: [
    {
      ticker: "MSFT",
      name: "Microsoft",
      source: { title: "Fund holdings", url: "https://example.com/holdings" },
    },
  ],
  missingInfo: [],
};
function constraints(
  overrides: Partial<Parameters<typeof suggestionConstraints>[0]> = {},
) {
  return suggestionConstraints({
    sectorSelected: true,
    research,
    snapshot,
    mandate,
    now,
    freshnessMinutes: 15,
    ...overrides,
  });
}
describe("research suggestion budgets and scope", () => {
  it("offers an overnight research budget while the final trade check still requires a fresh price", () => {
    const overnight = {
      ...research,
      prices: research.prices.map((price) => ({
        ...price,
        asOf: "2026-12-02T21:00:00Z",
      })),
    };
    const result = constraints({ research: overnight });
    expect(result.candidates[0]?.maxTradeValueUsd).toBe(1000);
    expect(result.candidates[0]?.priceNotice).toContain("Research estimate");
    const policy = evaluatePolicy({
      proposal: {
        action: "buy",
        ticker: "MSFT",
        suggestedNotional: 1000,
        rationale: "Research idea",
        evidenceFor: [],
        evidenceAgainst: [],
        uncertainty: "",
        missingInfo: [],
        alternativesConsidered: [],
      },
      snapshot,
      mandate,
      now,
      freshnessMinutes: 15,
      quotedPrice: overnight.prices[0],
    });
    expect(policy.outcome).toBe("blocked");
    expect(
      policy.checks.filter((item) => !item.passed).map((item) => item.id),
    ).toEqual(["data_freshness"]);
  });
  it("still rejects stale portfolio data when calculating a research budget", () => {
    expect(
      constraints({
        snapshot: { ...snapshot, fetchedAt: "2020-01-01T00:00:00Z" },
      }).candidates,
    ).toEqual([]);
  });
  it("keeps sector research on company buys despite an overweight existing holding", () => {
    const result = constraints();
    expect(result.goal).toBe("sector_buy");
    expect(result.candidates).toEqual([
      { ticker: "MSFT", action: "buy", maxTradeValueUsd: 1000 },
    ]);
  });
  it("reduces the buy budget to preserve cash", () => {
    const result = constraints({
      mandate: { ...mandate, minCashReservePct: 45 },
    });
    expect(result.candidates[0]?.maxTradeValueUsd).toBe(500);
  });
  it("reduces the buy budget to fit remaining position room", () => {
    const result = constraints({
      snapshot: {
        ...snapshot,
        positions: [{ ticker: "MSFT", quantity: "7", priceCents: 20_000 }],
      },
    });
    const maximum = result.candidates[0]?.maxTradeValueUsd;
    // A $6,400 portfolio with $1,400 already invested leaves about $200 room.
    expect(maximum).toBeGreaterThanOrEqual(200);
    expect(maximum).toBeLessThan(201);
  });
  it.each([
    { mandate: { ...mandate, excludedTickers: ["MSFT"] } },
    { mandate: { ...mandate, allowedActions: ["sell" as const] } },
    { mandate: { ...mandate, minCashReservePct: 60 } },
    { snapshot: { ...snapshot, cashCents: 0 } },
    {
      research: {
        ...research,
        prices: research.prices.map((price) => ({
          ...price,
          asOf: "2020-01-01T00:00:00Z",
        })),
      },
    },
    { research: { ...research, candidates: [] } },
  ])(
    "returns reasons instead of a sale when no sector buy qualifies: %o",
    (overrides) => {
      const result = constraints(overrides);
      expect(result.candidates).toEqual([]);
      expect(result.reasons.length).toBeGreaterThan(0);
    },
  );
});
