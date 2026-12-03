import type { Proposal } from "@/domain/decision";
import { multiplyMoney } from "@/domain/money";
import { evaluatePolicy } from "@/domain/policy";
import type { MarketResearch } from "@/domain/research";
import { assessResearchPrice } from "@/domain/research-prices";
import type { Mandate, PortfolioSnapshot, TradeAction } from "@/domain/types";

export interface SuggestionConstraints {
  goal: "sector_buy" | "portfolio_review";
  sector: string;
  candidates: Array<{
    ticker: string;
    action: TradeAction;
    maxTradeValueUsd: number;
    priceNotice?: string;
  }>;
  reasons: string[];
}

// Research ideas must fit the same checks as a submitted trade. The model never
// calculates its own budget or chooses an unrelated holding to sell.
export function suggestionConstraints(input: {
  sectorSelected: boolean;
  research: MarketResearch;
  snapshot: PortfolioSnapshot;
  mandate: Mandate;
  now: Date;
  freshnessMinutes: number;
}): SuggestionConstraints {
  const { research, snapshot, mandate } = input;
  const result: SuggestionConstraints = {
    goal: input.sectorSelected ? "sector_buy" : "portfolio_review",
    sector: research.sector,
    candidates: [],
    reasons: [],
  };
  const prices = input.sectorSelected
    ? research.prices.filter((price) =>
        research.candidates?.some((item) => item.ticker === price.ticker),
      )
    : research.prices;

  if (!prices.length)
    result.reasons.push(
      input.sectorSelected
        ? "No priced company stocks could be verified in your selected sector. Try the research again."
        : "No usable market prices were retrieved. Try the research again.",
    );

  for (const price of prices) {
    const assessment = assessResearchPrice(
      price,
      input.now,
      input.freshnessMinutes,
    );
    if (!assessment.usable) {
      if (!result.reasons.includes(assessment.reason))
        result.reasons.push(assessment.reason);
      continue;
    }
    for (const action of input.sectorSelected
      ? (["buy"] as const)
      : (["buy", "sell"] as const)) {
      const proposal: Proposal = {
        action,
        ticker: price.ticker,
        suggestedNotional: 0.01,
        rationale: "Budget check",
        evidenceFor: [],
        evidenceAgainst: [],
        uncertainty: "",
        missingInfo: [],
        alternativesConsidered: [],
      };
      const check = (cents: number) =>
        evaluatePolicy({
          ...input,
          proposal: { ...proposal, suggestedNotional: cents / 100 },
          // Budget only: the reported price has its own bounded research-age
          // check above. Portfolio freshness and every money rule still apply.
          // runAgent passes the full timestamp to the final strict trade check.
          quotedPrice: { ticker: price.ticker, priceCents: price.priceCents },
        });
      // Keep the configured order limit as a ceiling for generated ideas even
      // when its manual-trade check is disabled. Never exceed cash or holdings.
      let upper = Math.max(0, mandate.maxOrderNotionalCents);
      if (action === "buy") upper = Math.min(upper, snapshot.cashCents ?? 0);
      else {
        const position = snapshot.positions.find(
          (item) => item.ticker === price.ticker,
        );
        upper = Math.min(
          upper,
          position ? multiplyMoney(position.quantity, price.priceCents) : 0,
        );
      }
      if (upper < 1) {
        const reason =
          action === "buy"
            ? "No cash is available within your trade limit for a buy idea."
            : "No shares are available to sell within your trade limit.";
        if (!result.reasons.includes(reason)) result.reasons.push(reason);
        continue;
      }
      const atLimit = check(upper);
      if (upper > 0 && atLimit.outcome === "allowed") {
        result.candidates.push({
          ticker: price.ticker,
          action,
          maxTradeValueUsd: upper / 100,
          ...(assessment.estimate
            ? { priceNotice: assessment.estimate.notice }
            : {}),
        });
        continue;
      }
      const atMinimum = check(1);
      // Buy checks become stricter as the amount increases. A sale may instead
      // need a minimum size to fix concentration, so never binary-search sells.
      if (action === "buy" && atMinimum.outcome === "allowed") {
        let lower = 1;
        while (lower < upper) {
          const middle = lower + Math.ceil((upper - lower) / 2);
          if (check(middle).outcome === "allowed") lower = middle;
          else upper = middle - 1;
        }
        result.candidates.push({
          ticker: price.ticker,
          action,
          maxTradeValueUsd: lower / 100,
          ...(assessment.estimate
            ? { priceNotice: assessment.estimate.notice }
            : {}),
        });
      } else {
        for (const item of (action === "buy" ? atMinimum : atLimit).checks) {
          if (!item.passed && !result.reasons.includes(item.detail))
            result.reasons.push(item.detail);
        }
      }
    }
  }
  result.reasons = result.reasons.slice(0, 5);
  return result;
}
