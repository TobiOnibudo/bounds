import { describe, expect, it } from "vitest";
import { stockResearchProposal } from "@/domain/stock-discovery";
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
describe("stock research does not propose a sized trade", () => {
  it("preserves the research answer without applying an amount check", () => {
    const proposal = stockResearchProposal(research);
    expect(proposal.rationale).toBe(research.answer?.summary);
    expect(proposal.rationale).not.toMatch(/SPY|BTC|allocation/);
    expect(proposal.research?.answer?.companies[0]?.ticker).toBe("MSFT");
    expect(proposal.action).toBe("none"); // No price/amount was submitted for a trade check.
  });
});
