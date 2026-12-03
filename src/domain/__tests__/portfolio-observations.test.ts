import { describe, expect, it } from "vitest";
import { portfolioObservations } from "@/domain/portfolio-observations";
import type { Mandate, PortfolioSnapshot } from "@/domain/types";

const snapshot: PortfolioSnapshot = {
  fetchedAt: "2026-12-02T12:00:00Z",
  sourceSyncedAt: null,
  cashCents: 10_000,
  positions: [{ ticker: "AAPL", quantity: "9", priceCents: 10_000 }],
};
const mandate: Mandate = {
  maxPositionPct: 50,
  minCashReservePct: 20,
  maxOrderNotionalCents: 50_000,
  excludedTickers: ["AAPL"],
  allowedActions: ["buy", "sell"],
};

describe("portfolio observations for AI context", () => {
  it("supplies measured concentration, reserve and exclusion evidence", () => {
    const result = portfolioObservations(snapshot, mandate)!;
    expect(result.totalCents).toBe(100_000);
    expect(result.cashPct).toBe(10);
    expect(result.observations).toEqual([
      expect.stringContaining("10.0%"),
      expect.stringContaining("90.0%"),
      expect.stringContaining("does not authorize a sale"),
    ]);
  });
  it("respects disabled rules", () => {
    expect(
      portfolioObservations(snapshot, {
        ...mandate,
        enabledRules: {
          cash: false,
          exposure: false,
          restricted: false,
          order: true,
        },
      })?.observations,
    ).toEqual([]);
  });
  it("does not report cash as an oversized stock position", () => {
    expect(
      portfolioObservations(
        { ...snapshot, cashCents: 1_000_000 },
        {
          ...mandate,
          excludedTickers: [],
        },
      )?.observations,
    ).toEqual([]);
  });
  it("does not fabricate observations from incomplete pricing", () => {
    expect(
      portfolioObservations(
        {
          ...snapshot,
          positions: [{ ...snapshot.positions[0]!, priceCents: null }],
        },
        mandate,
      ),
    ).toBeNull();
  });
});
