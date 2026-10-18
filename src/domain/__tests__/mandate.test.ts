import { describe, expect, it } from "vitest";

import { MandateInputSchema, normalizeTickers } from "@/domain/mandate";

describe("mandate", () => {
  it("normalizes and deduplicates excluded tickers", () => {
    expect(normalizeTickers([" aapl ", "MSFT", "AAPL"])).toEqual([
      "AAPL",
      "MSFT",
    ]);
  });

  it("rejects out-of-range constraints", () => {
    expect(
      MandateInputSchema.safeParse({
        maxPositionPct: 0,
        minCashReservePct: 5,
        maxOrderNotional: 100,
        excludedTickers: [],
        allowedActions: ["buy"],
      }).success,
    ).toBe(false);
  });
});
