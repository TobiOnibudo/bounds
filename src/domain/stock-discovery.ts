import type { Proposal } from "@/domain/decision";
import type { MarketResearch } from "@/domain/research";

export function stockResearchProposal(research: MarketResearch): Proposal {
  return {
    action: "none",
    ticker: null,
    suggestedNotional: null,
    rationale:
      research.portfolioRanking?.summary ??
      research.answer?.summary ??
      "The research answer could not be completed. Review the retrieved findings and sources, or try again.",
    evidenceFor:
      research.answer?.companies
        .slice(0, 5)
        .map((company) => company.reason.slice(0, 300)) ?? [],
    evidenceAgainst: research.answer?.limitations ?? [],
    uncertainty:
      "These are research leads from a limited shortlist. A trade needs its own price, amount and rule check.",
    missingInfo: research.answer
      ? []
      : ["A supported answer to your stock question could not be completed."],
    alternativesConsidered: [
      "Compare the researched companies before choosing a trade.",
      "Do nothing",
    ],
    research,
  };
}
