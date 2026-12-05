import "server-only";

import OpenAI from "openai";
import YahooFinance from "yahoo-finance2";
import { MarketResearchSchema, type MarketResearch } from "@/domain/research";
import { RESEARCH_SECTORS, type ResearchSector } from "@/lib/research-sectors";
import { researchDiscoveredCompanies } from "@/server/market/stock-research";
import { lookupMarketData } from "@/server/market/market-data";
import { searchPublicResearch } from "@/server/market/web-research";

async function sectorCompanies(symbol: string) {
  const yahoo = new YahooFinance({
    suppressNotices: ["yahooSurvey"],
    versionCheck: false,
    fetch: (input, options) =>
      fetch(input, { ...options, signal: AbortSignal.timeout(8_000) }),
  });
  const result = await yahoo.quoteSummary(symbol, { modules: ["topHoldings"] });
  const source = {
    title: `${symbol} reported fund holdings - Yahoo Finance`,
    url: `https://finance.yahoo.com/quote/${encodeURIComponent(symbol)}/holdings/`,
  };
  return [...(result.topHoldings?.holdings ?? [])]
    .sort((a, b) => b.holdingPercent - a.holdingPercent)
    .filter(
      (holding, index, all) =>
        /^[A-Z][A-Z0-9.-]{0,9}$/.test(holding.symbol) &&
        all.findIndex((item) => item.symbol === holding.symbol) === index,
    )
    .slice(0, 4)
    .map((holding) => ({
      ticker: holding.symbol,
      name: holding.holdingName.slice(0, 200),
      source,
    }));
}

export async function researchMarket(input: {
  sector: ResearchSector;
  question: string;
  tickers: string[];
  goal?: "discover" | "portfolio_review";
}): Promise<MarketResearch> {
  if (input.goal === "discover") return researchDiscoveredCompanies(input);
  const resolvedSector = input.sector;
  const sector =
    RESEARCH_SECTORS.find((item) => item.value === resolvedSector) ??
    RESEARCH_SECTORS[0];
  let candidates: NonNullable<MarketResearch["candidates"]> = [];
  const discoveryMissing: string[] = [];
  if (input.sector !== "portfolio") {
    try {
      candidates = await sectorCompanies(sector.symbol);
      if (!candidates.length) throw new Error("No company holdings returned");
    } catch {
      discoveryMissing.push(
        "Company stocks in this sector could not be verified. The sector fund is background information, not a substitute stock idea.",
      );
    }
  }
  const symbols = [
    ...new Set([
      ...(input.sector === "portfolio" ? input.tickers.slice(0, 3) : []),
      ...candidates.map((item) => item.ticker),
      sector.symbol,
    ]),
  ].slice(0, 5);
  const [market, web] = await Promise.allSettled([
    lookupMarketData(symbols).then((result) => result.observations),
    searchPublicResearch({
      sector: sector.label,
      question: input.question,
      symbols,
      angle: "comparison",
    }),
  ]);
  const shortlistSource = candidates[0]?.source;
  const findings = [
    ...(shortlistSource
      ? [
          {
            text: `This limited shortlist uses reported holdings of ${sector.symbol}: ${candidates.map((item) => item.ticker).join(", ")}. Fund weight is not an investment ranking.`,
            source: shortlistSource,
          },
        ]
      : []),
    ...(web.status === "fulfilled" ? web.value : []),
    ...(market.status === "fulfilled"
      ? market.value.map((item) => item.finding)
      : []),
  ];
  const missingInfo: string[] = [...discoveryMissing];
  for (const [source, result] of [
    ["prices", market],
    ["web", web],
  ] as const) {
    if (result.status === "rejected")
      console.warn("Market research source unavailable", {
        source,
        name: result.reason instanceof Error ? result.reason.name : "unknown",
        status:
          result.reason instanceof OpenAI.APIError
            ? result.reason.status
            : undefined,
        code:
          result.reason instanceof OpenAI.APIError
            ? result.reason.code
            : undefined,
      });
  }
  if (web.status === "rejected" || web.value.length === 0)
    missingInfo.push(
      "Current news and company research could not be retrieved. Try again in a moment.",
    );
  if (market.status === "rejected" || market.value.length === 0)
    missingInfo.push(
      "Fresh USD price data could not be retrieved. Any trade still needs a usable price.",
    );
  else {
    const missing = symbols.filter(
      (symbol) => !market.value.some((item) => item.price.ticker === symbol),
    );
    if (missing.length)
      missingInfo.push(
        `Price data is missing for ${missing.join(", ")}. These prices were not guessed.`,
      );
  }
  const boundedFindings = findings.slice(0, 30);
  return MarketResearchSchema.parse({
    kind: "portfolio_review",
    sector: sector.label,
    question: input.question,
    checkedAt: new Date().toISOString(),
    status:
      findings.length === 0
        ? "unavailable"
        : missingInfo.length
          ? "limited"
          : "available",
    findings: boundedFindings,
    prices:
      market.status === "fulfilled"
        ? market.value.map((item) => item.price)
        : [],
    candidates,
    missingInfo,
  });
}
