import { describe, expect, it } from "vitest";

import { simulateTrade, summarizePortfolio } from "@/domain/portfolio";
import type { PortfolioSnapshot } from "@/domain/types";

const snapshot: PortfolioSnapshot = {
  fetchedAt: "2026-10-17T12:00:00.000Z",
  sourceSyncedAt: null,
  cashCents: 10_000,
  positions: [
    { ticker: "AAPL", quantity: "1", priceCents: 10_000 },
    { ticker: "MSFT", quantity: "1", priceCents: 10_001 },
  ],
};

describe("portfolio math", () => {
  it("uses the review price consistently for existing holdings without inventing a gain or loss", () => {
    const result = simulateTrade(snapshot, {
      action: "buy",
      ticker: "AAPL",
      notionalCents: 5000,
      quantity: "0.25",
      priceCents: 20000,
    });
    expect(result?.before.totalCents).toBe(40001);
    expect(result?.after.totalCents).toBe(result?.before.totalCents);
    expect(snapshot.positions[0]?.priceCents).toBe(10000);
  });
  it("allocates exactly 100% using deterministic largest remainders", () => {
    const summary = summarizePortfolio(snapshot);

    expect(summary?.totalCents).toBe(30_001);
    expect(
      summary?.allocations.reduce((sum, item) => sum + item.weightBps, 0),
    ).toBe(10_000);
  });

  it("simulates buys without changing total portfolio value", () => {
    const simulation = simulateTrade(snapshot, {
      action: "buy",
      ticker: "AAPL",
      notionalCents: 5_000,
      quantity: "0.50000000",
      priceCents: 10_000,
    });

    expect(simulation?.after.totalCents).toBe(simulation?.before.totalCents);
    expect(simulation?.cashAfterCents).toBe(5_000);
    expect(
      simulation?.after.allocations.find((item) => item.ticker === "AAPL")
        ?.valueCents,
    ).toBe(15_000);
  });

  it("fails closed when a price is unavailable", () => {
    expect(
      summarizePortfolio({
        ...snapshot,
        positions: [{ ticker: "AAPL", quantity: "1", priceCents: null }],
      }),
    ).toBeNull();
  });
});
