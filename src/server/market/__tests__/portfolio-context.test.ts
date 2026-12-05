import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({ summary: vi.fn() }));
vi.mock("yahoo-finance2", () => ({
  default: class {
    quoteSummary = mock.summary;
  },
}));
import {
  lookupSectorExposures,
  personalizeStockResearch,
} from "@/server/market/portfolio-context";

describe("public sector context for local portfolio ranking", () => {
  beforeEach(() => vi.resetAllMocks());
  it("identifies companies and partial fund sector weights without treating crypto as a sector", async () => {
    mock.summary.mockImplementation((ticker: string) => {
      if (ticker === "MSFT")
        return {
          quoteType: { quoteType: "EQUITY" },
          assetProfile: { sector: "Technology" },
        };
      if (ticker === "SPY")
        return {
          quoteType: { quoteType: "ETF" },
          topHoldings: {
            sectorWeightings: [{ technology: 0.4 }, { healthcare: 0.1 }],
          },
        };
      if (ticker === "FAIL") throw new Error("Unavailable");
      return { quoteType: { quoteType: "CRYPTOCURRENCY" } };
    });
    const result = await lookupSectorExposures([
      " msft ",
      "SPY",
      "BTC",
      "FAIL",
      "MSFT",
      "../invalid",
    ]);
    expect(result.MSFT?.weights).toEqual({ technology: 1 });
    expect(result.SPY?.weights).toEqual({ technology: 0.4, healthcare: 0.1 });
    expect(result.SPY?.source.url).toContain("SPY/holdings/");
    expect(result.BTC).toBeUndefined();
    expect(mock.summary).toHaveBeenCalledTimes(4);
  });
  it("rejects impossible fund weights and tolerates small rounding differences", async () => {
    mock.summary.mockImplementation((ticker: string) => ({
      quoteType: { quoteType: "ETF" },
      topHoldings: {
        sectorWeightings: [
          { technology: 0.7 },
          { healthcare: ticker === "BAD" ? 0.7 : 0.31 },
        ],
      },
    }));
    const result = await lookupSectorExposures(["BAD", "ROUND"]);
    expect(result.BAD).toBeUndefined();
    expect(
      Object.values(result.ROUND?.weights ?? {}).reduce(
        (sum, value) => sum + value,
        0,
      ),
    ).toBeCloseTo(1);
  });
  it("bounds lookups and concurrency for larger portfolios", async () => {
    let active = 0;
    let peak = 0;
    mock.summary.mockImplementation(async () => {
      peak = Math.max(peak, ++active);
      await Promise.resolve();
      active--;
      return {
        quoteType: { quoteType: "EQUITY" },
        assetProfile: { sector: "Technology" },
      };
    });
    await lookupSectorExposures(
      Array.from({ length: 40 }, (_, index) => `STOCK${index}`),
    );
    expect(mock.summary).toHaveBeenCalledTimes(24);
    expect(peak).toBeLessThanOrEqual(4);
  });
  it("ranks locally with no cash or trade allowance and sends only public symbols to the provider", async () => {
    mock.summary.mockResolvedValue({
      quoteType: { quoteType: "EQUITY" },
      assetProfile: { sector: "Technology" },
    });
    const now = new Date("2026-12-05T20:00:00Z");
    const source = {
      title: "Company filing",
      url: "https://example.com/filing",
    };
    const result = await personalizeStockResearch({
      research: {
        kind: "stock_discovery",
        sector: "Technology",
        question: "Give me ideas",
        status: "available",
        checkedAt: now.toISOString(),
        findings: [],
        missingInfo: [],
        prices: [],
        answer: {
          summary: "Two company research cases.",
          sources: [source],
          limitations: [],
          companies: ["MSFT", "AAPL"].map((ticker) => ({
            ticker,
            name: ticker,
            reason: "Supported growth case.",
            risk: "Business risk.",
            sources: [source],
          })),
        },
      },
      snapshot: {
        fetchedAt: now.toISOString(),
        sourceSyncedAt: null,
        cashCents: 0,
        positions: [{ ticker: "MSFT", quantity: "123.45", priceCents: 43210 }],
      },
      mandate: {
        allowedActions: [],
        excludedTickers: [],
        maxOrderNotionalCents: 0,
        maxPositionPct: 1,
        minCashReservePct: 100,
      },
      now,
      freshnessMinutes: 15,
    });
    expect(result.answer?.companies.map((company) => company.ticker)).toEqual([
      "AAPL",
      "MSFT",
    ]);
    expect(
      result.portfolioFit?.every((fit) => fit.status === "research_only"),
    ).toBe(true);
    for (const args of mock.summary.mock.calls) {
      expect(args).toEqual([
        expect.stringMatching(/^(MSFT|AAPL)$/),
        { modules: ["assetProfile", "topHoldings", "quoteType"] },
      ]);
      expect(JSON.stringify(args)).not.toMatch(
        /123\.45|43210|cashCents|quantity/,
      );
    }
  });
});
