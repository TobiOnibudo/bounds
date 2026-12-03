import { summarizePortfolio } from "@/domain/portfolio";
import type { Mandate, PortfolioSnapshot } from "@/domain/types";

export function portfolioObservations(
  snapshot: PortfolioSnapshot,
  mandate: Mandate,
) {
  const summary = summarizePortfolio(snapshot);
  if (!summary || snapshot.cashCents === null) return null;
  const cashPct =
    summary.totalCents > 0
      ? (snapshot.cashCents / summary.totalCents) * 100
      : 0;
  const observations: string[] = [];
  if (
    mandate.enabledRules?.cash !== false &&
    cashPct < mandate.minCashReservePct
  ) {
    observations.push(
      `Cash is ${cashPct.toFixed(1)}% of the portfolio, below the ${mandate.minCashReservePct}% minimum reserve.`,
    );
  }
  for (const allocation of summary.allocations) {
    if (allocation.ticker === "CASH") continue;
    const weight = allocation.weightBps / 100;
    if (
      mandate.enabledRules?.exposure !== false &&
      weight > mandate.maxPositionPct
    ) {
      observations.push(
        `${allocation.ticker} is ${weight.toFixed(1)}% of the portfolio, above the ${mandate.maxPositionPct}% position cap.`,
      );
    }
    if (
      mandate.enabledRules?.restricted !== false &&
      mandate.excludedTickers.includes(allocation.ticker)
    ) {
      observations.push(
        `${allocation.ticker} is currently held and is on the excluded ticker list. An exclusion alone does not authorize a sale.`,
      );
    }
  }
  return {
    totalCents: summary.totalCents,
    cashPct: Number(cashPct.toFixed(2)),
    observations,
    scope:
      "These observations describe account allocation and rule fit. Any market research is supplied separately.",
  };
}
