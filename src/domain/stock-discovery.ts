import type { Proposal } from "@/domain/decision";
import type { MarketResearch } from "@/domain/research";
import { suggestionConstraints } from "@/domain/suggestion-constraints";
import type { Mandate, PortfolioSnapshot } from "@/domain/types";

export function stockResearchProposal(research: MarketResearch): Proposal {
  return {
    action: "none",
    ticker: null,
    suggestedNotional: null,
    rationale:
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

export function stockResearchFit(input: {
  research: MarketResearch;
  snapshot: PortfolioSnapshot;
  mandate: Mandate;
  now: Date;
  freshnessMinutes: number;
}): NonNullable<MarketResearch["portfolioFit"]> {
  return (input.research.answer?.companies ?? []).map((company) => {
    const constraints = suggestionConstraints({
      ...input,
      sectorSelected: true,
      research: {
        ...input.research,
        candidates: input.research.candidates?.filter(
          (candidate) => candidate.ticker === company.ticker,
        ),
        prices: input.research.prices.filter(
          (price) => price.ticker === company.ticker,
        ),
      },
    });
    const buy = constraints.candidates.find(
      (candidate) => candidate.action === "buy",
    );
    return {
      ticker: company.ticker,
      maxTradeValueUsd: buy?.maxTradeValueUsd ?? null,
      reasons: buy
        ? []
        : constraints.reasons.map((reason) => reason.slice(0, 300)),
      ...(buy?.priceNotice ? { priceNotice: buy.priceNotice } : {}),
    };
  });
}
