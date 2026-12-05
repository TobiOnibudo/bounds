import "server-only";

import YahooFinance from "yahoo-finance2";
import {
  SECTOR_LABELS,
  rankResearchForPortfolio,
  type SectorExposure,
} from "@/domain/portfolio-research-ranking";
import { positionValueCents } from "@/domain/portfolio";
import type { MarketResearch } from "@/domain/research";
import type { Mandate, PortfolioSnapshot } from "@/domain/types";

const yahoo = new YahooFinance({
  suppressNotices: ["yahooSurvey"],
  versionCheck: false,
  fetch: (input, options) =>
    fetch(input, { ...options, signal: AbortSignal.timeout(3_000) }),
});
const sectorKey = (value: string) => value.toLowerCase().replace(/[^a-z]/g, "");

export async function lookupSectorExposures(
  symbols: string[],
): Promise<Record<string, SectorExposure>> {
  const unique = [
    ...new Set(symbols.map((ticker) => ticker.trim().toUpperCase())),
  ]
    .filter((ticker) => /^[A-Z][A-Z0-9.-]{0,9}$/.test(ticker))
    .slice(0, 24);
  const entries: Array<[string, SectorExposure]> = [];
  for (let offset = 0; offset < unique.length; offset += 4) {
    const batch = await Promise.allSettled(
      unique
        .slice(offset, offset + 4)
        .map(async (ticker): Promise<[string, SectorExposure] | null> => {
          const result = await yahoo.quoteSummary(ticker, {
            modules: ["assetProfile", "topHoldings", "quoteType"],
          });
          const kind = result.quoteType?.quoteType;
          const source = {
            title: `${ticker} sector information - Yahoo Finance`,
            url: `https://finance.yahoo.com/quote/${encodeURIComponent(ticker)}/${kind === "ETF" || kind === "MUTUALFUND" ? "holdings/" : "profile/"}`,
          };
          if (kind === "EQUITY" && result.assetProfile?.sector) {
            const sector = sectorKey(result.assetProfile.sector);
            if (SECTOR_LABELS[sector])
              return [
                ticker,
                { kind: "company", weights: { [sector]: 1 }, source },
              ];
          }
          if (kind !== "ETF" && kind !== "MUTUALFUND") return null;
          const weights: Record<string, number> = {};
          for (const entry of result.topHoldings?.sectorWeightings ?? []) {
            for (const [key, value] of Object.entries(entry)) {
              const sector = sectorKey(key);
              if (
                SECTOR_LABELS[sector] &&
                typeof value === "number" &&
                Number.isFinite(value) &&
                value >= 0 &&
                value <= 1
              )
                weights[sector] = value;
            }
          }
          const total = Object.values(weights).reduce(
            (sum, value) => sum + value,
            0,
          );
          // Preserve unknown portions of a fund; do not scale incomplete data up.
          if (total > 1.05) return null;
          if (total > 1)
            for (const sector of Object.keys(weights))
              weights[sector] = (weights[sector] ?? 0) / total;
          return [ticker, { kind: "fund", weights, source }];
        }),
    );
    for (const result of batch)
      if (result.status === "fulfilled" && result.value)
        entries.push(result.value);
  }
  return Object.fromEntries(entries);
}

export async function personalizeStockResearch(input: {
  research: MarketResearch;
  snapshot: PortfolioSnapshot;
  mandate: Mandate;
  now: Date;
  freshnessMinutes: number;
}) {
  if (!input.research.answer?.companies.length) return input.research;
  const largestHoldings = input.snapshot.positions
    .filter((position) => Number(position.quantity) > 0)
    .map((position) => ({
      ticker: position.ticker,
      value: positionValueCents(position) ?? 0,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 16);
  // Only public symbols go to the market-data provider. Balances, quantities,
  // allocation weights and the local ranking never go to a language model.
  const sectors = await lookupSectorExposures([
    ...input.research.answer.companies.map((company) => company.ticker),
    ...largestHoldings.map((position) => position.ticker),
  ]);
  return rankResearchForPortfolio({ ...input, sectors });
}
