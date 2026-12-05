import { positionValueCents, summarizePortfolio } from "@/domain/portfolio";
import type { MarketResearch, ResearchSource } from "@/domain/research";
import type { Mandate, PortfolioSnapshot } from "@/domain/types";

export const SECTOR_LABELS: Record<string, string> = {
  technology: "Technology",
  healthcare: "Healthcare",
  financialservices: "Financial services",
  energy: "Energy",
  industrials: "Industrials",
  consumercyclical: "Consumer spending",
  consumerdefensive: "Consumer essentials",
  communicationservices: "Communication services",
  utilities: "Utilities",
  basicmaterials: "Materials",
  realestate: "Real estate",
};

export type SectorExposure = {
  kind: "company" | "fund";
  weights: Record<string, number>;
  source: ResearchSource;
};

const symbol = (ticker: string) => ticker.trim().toUpperCase();
const pct = (value: number) => Math.min(100, Math.max(0, value * 100));
const percent = (value: number) => `${value.toFixed(1)}%`;

export function rankResearchForPortfolio(input: {
  research: MarketResearch;
  snapshot: PortfolioSnapshot;
  mandate: Mandate;
  now: Date;
  freshnessMinutes: number;
  sectors: Record<string, SectorExposure>;
}): MarketResearch {
  const { research, snapshot, mandate, sectors } = input;
  const answer = research.answer;
  if (!answer?.companies.length) return research;
  const summary = summarizePortfolio(snapshot);
  const age = input.now.getTime() - new Date(snapshot.fetchedAt).getTime();
  const fresh =
    Number.isFinite(age) && age >= 0 && age <= input.freshnessMinutes * 60_000;
  const usablePortfolio = fresh && summary !== null && summary.totalCents > 0;
  const total = summary?.totalCents ?? 0;
  const holdings = new Map<string, number>();
  const owned = new Set(
    snapshot.positions
      .filter((position) => Number(position.quantity) > 0)
      .map((position) => symbol(position.ticker)),
  );
  const sectorValues = new Map<string, number>();
  let unclassifiedValue = 0;
  let fundValue = 0;
  for (const position of snapshot.positions) {
    const value = positionValueCents(position);
    if (value === null || value <= 0) continue;
    const ticker = symbol(position.ticker);
    holdings.set(ticker, (holdings.get(ticker) ?? 0) + value);
    const profile = sectors[ticker];
    if (profile?.kind === "fund") fundValue += value;
    let classified = 0;
    for (const [sector, fraction] of Object.entries(profile?.weights ?? {})) {
      if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) continue;
      sectorValues.set(
        sector,
        (sectorValues.get(sector) ?? 0) + value * fraction,
      );
      classified += fraction;
    }
    unclassifiedValue += value * Math.max(0, 1 - Math.min(1, classified));
  }
  const unknownPct = total > 0 ? pct(unclassifiedValue / total) : 100;
  const ranked = answer.companies.map((company, index) => {
    const ticker = symbol(company.ticker);
    const positionValue = holdings.get(ticker) ?? 0;
    const alreadyOwned = owned.has(ticker);
    const positionPct = usablePortfolio ? pct(positionValue / total) : null;
    const restricted =
      mandate.enabledRules?.restricted !== false &&
      mandate.excludedTickers.some((item) => symbol(item) === ticker);
    const status = !usablePortfolio
      ? ("needs_data" as const)
      : restricted
        ? ("restricted" as const)
        : ("research_only" as const);
    const profile = sectors[ticker];
    const sector =
      profile?.kind === "company"
        ? Object.keys(profile.weights).find((key) => profile.weights[key] === 1)
        : undefined;
    const sectorExposurePct =
      usablePortfolio && sector
        ? pct((sectorValues.get(sector) ?? 0) / total)
        : undefined;
    const notes: string[] = [];
    if (alreadyOwned) {
      notes.push(
        positionPct === null
          ? `You already own ${ticker}. Its current share of your portfolio could not be checked.`
          : `You already own ${ticker}: ${percent(positionPct)} of your portfolio. Buying more would increase that position.`,
      );
    } else {
      notes.push(
        `${ticker} is not a direct holding in your connected portfolio. A new holding does not necessarily add diversification.`,
      );
    }
    if (sector && sectorExposurePct !== undefined) {
      notes.push(
        `Your identified ${SECTOR_LABELS[sector] ?? sector} exposure is ${unknownPct > 0.05 ? "at least " : "about "}${percent(sectorExposurePct)} of your portfolio, including available fund sector weights. Buying this stock would increase that exposure.`,
      );
    } else {
      notes.push(
        "Sector overlap could not be checked reliably for this idea. It receives no diversification advantage in the ranking.",
      );
    }
    if (restricted) {
      notes.push(
        usablePortfolio
          ? `${ticker} is on your excluded-stocks list. It remains visible for research but ranks below ideas you have not excluded.`
          : `${ticker} is on your excluded-stocks list. It remains visible for research; refresh your portfolio before its place in the ranking is reassessed.`,
      );
    } else if (!usablePortfolio) {
      notes.push(
        "Updated portfolio data is needed to assess its current fit. The business research is still available.",
      );
    }
    if (fundValue > 0)
      notes.push(
        "Your funds may also hold this stock indirectly. Individual fund holdings have not been fully checked, even where sector weights are available.",
      );
    return {
      company,
      researchRank: index + 1,
      fit: {
        ticker: company.ticker,
        maxTradeValueUsd: null,
        reasons: [],
        status,
        alreadyOwned,
        positionPct,
        ...(sector
          ? {
              sector: SECTOR_LABELS[sector] ?? sector,
              sectorSource: profile?.source,
            }
          : {}),
        ...(sectorExposurePct !== undefined ? { sectorExposurePct } : {}),
        notes,
      },
      // Unknown exposure is treated conservatively rather than as zero overlap.
      overlap:
        sectorExposurePct !== undefined
          ? Math.min(100, sectorExposurePct + unknownPct)
          : 100,
    };
  });
  if (usablePortfolio) {
    const priority = { research_only: 0, needs_data: 0, restricted: 1 };
    ranked.sort(
      (a, b) =>
        priority[a.fit.status] - priority[b.fit.status] ||
        a.overlap - b.overlap ||
        Number(a.fit.alreadyOwned) - Number(b.fit.alreadyOwned) ||
        (a.fit.positionPct ?? 0) - (b.fit.positionPct ?? 0) ||
        a.researchRank - b.researchRank,
    );
  }
  const first = ranked[0];
  const notes = [
    "Your holdings are considered locally after public company research. Your balances and holdings are not sent to the research model.",
    "Cash, trade-size limits and position limits do not block these suggestions or change their ranking. Those rules are checked when you enter a specific trade and amount.",
    "Sector weights can change and do not measure correlations or all company overlap inside funds. This ranking does not predict returns or approve a trade.",
  ];
  if (!usablePortfolio)
    notes.push(
      "Your portfolio data is stale or incomplete, so the original market-research order has been preserved.",
    );
  if (usablePortfolio && unknownPct > 0.05)
    notes.push(
      `Sector information is unavailable for ${percent(unknownPct)} of your portfolio. The ranking treats that exposure as unknown, not as diversification.`,
    );
  if (fundValue > 0)
    notes.push(
      "You own funds. Available sector weights are included, but a stock may also be held indirectly inside a fund; individual fund holdings have not been fully checked.",
    );
  return {
    ...research,
    answer: { ...answer, companies: ranked.map((item) => item.company) },
    portfolioFit: ranked.map((item, index) => ({
      ...item.fit,
      rank: index + 1,
      researchRank: item.researchRank,
    })),
    portfolioRanking: {
      summary: !usablePortfolio
        ? "Portfolio fit could not be ranked reliably. These companies remain in market-research order."
        : first?.fit.status === "research_only"
          ? `${first.company.name} ranks first for your portfolio among the companies supported by this research. The points below explain how each idea relates to your existing holdings. No trade amount has been checked.`
          : "These research ideas remain available. Stocks on your excluded list are marked below; no trade amount has been checked.",
      method:
        "Among research-supported companies, stocks on your excluded list are placed last. Lower identified sector overlap is preferred next, then less exposure to an existing individual holding. The original business-research order breaks ties. Unknown sector data receives no diversification advantage. Cash and amount rules do not affect this order.",
      notes: notes.slice(0, 5),
      snapshotAt: snapshot.fetchedAt,
    },
  };
}
