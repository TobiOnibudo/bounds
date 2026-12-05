import { describe, expect, it } from "vitest";
import {
  stockResearchFit,
  stockResearchProposal,
} from "@/domain/stock-discovery";
import type { MarketResearch } from "@/domain/research";
const source = { title: "Company filing", url: "https://example.com/filing" };
const now = new Date("2026-12-05T20:00:00Z");
const research: MarketResearch = {
  kind: "stock_discovery",
  sector: "Technology",
  question: "What new tech stock should I buy?",
  checkedAt: now.toISOString(),
  status: "available",
  findings: [{ text: "Microsoft reports growth.", source }],
  prices: [
    {
      ticker: "MSFT",
      priceCents: 40000,
      currency: "USD",
      asOf: "2026-12-04T21:00:00Z",
    },
  ],
  candidates: [{ ticker: "MSFT", name: "Microsoft", source }],
  missingInfo: [],
  answer: {
    summary: "Investigate Microsoft and compare valuation with its growth.",
    sources: [source],
    companies: [
      {
        ticker: "MSFT",
        name: "Microsoft",
        reason: "Reported growth merits research.",
        risk: "Valuation may already reflect growth.",
        sources: [source],
      },
    ],
    limitations: [],
  },
};
describe("stock research remains separate from portfolio fit", () => {
  it("preserves the researched answer when account rules prevent a new purchase", () => {
    const fit = stockResearchFit({
      research,
      snapshot: {
        fetchedAt: now.toISOString(),
        sourceSyncedAt: null,
        cashCents: 0,
        positions: [
          { ticker: "SPY", quantity: "100", priceCents: 10000 },
          { ticker: "BTC", quantity: "2", priceCents: 5000000 },
        ],
      },
      mandate: {
        maxOrderNotionalCents: 100000,
        maxPositionPct: 25,
        minCashReservePct: 10,
        excludedTickers: [],
        allowedActions: ["buy", "sell"],
      },
      now,
      freshnessMinutes: 15,
    });
    expect(fit[0]?.maxTradeValueUsd).toBeNull();
    expect(fit[0]?.reasons.join(" ")).toContain("cash");
    const proposal = stockResearchProposal({ ...research, portfolioFit: fit });
    expect(proposal.rationale).toBe(research.answer?.summary);
    expect(proposal.rationale).not.toMatch(/SPY|BTC|allocation/);
    expect(proposal.research?.answer?.companies[0]?.ticker).toBe("MSFT");
    expect(proposal.action).toBe("none"); // No price/amount was submitted for a trade check.
  });
});
