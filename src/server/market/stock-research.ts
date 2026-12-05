import "server-only";

import { MarketResearchSchema, type MarketResearch } from "@/domain/research";
import { RESEARCH_SECTORS, type ResearchSector } from "@/lib/research-sectors";
import { answerStockQuestion } from "@/server/market/answer";
import { discoverCompanies } from "@/server/market/discovery";
import { lookupMarketData } from "@/server/market/market-data";
import { resolveStockSector } from "@/server/market/scope";
import { searchPublicResearch } from "@/server/market/web-research";

export async function researchDiscoveredCompanies(input: {
  sector: ResearchSector;
  question: string;
}): Promise<MarketResearch> {
  const resolvedSector = await resolveStockSector(input.sector, input.question);
  const sector =
    RESEARCH_SECTORS.find((item) => item.value === resolvedSector) ??
    RESEARCH_SECTORS[1];
  const scope = { sector: sector.label, question: input.question };
  const discovered = await discoverCompanies(scope);
  const missingInfo = [...discovered.missingInfo];
  const screeningNotes: string[] = [];
  const symbols = discovered.candidates.map((candidate) => candidate.ticker);
  // Neither a seed fund nor account positions participate in discovery.
  const market = symbols.length
    ? await lookupMarketData(symbols).catch(() => null)
    : null;
  const verified = discovered.candidates.flatMap((candidate) => {
    const listing = market?.listings.find(
      (item) => item.ticker === candidate.ticker,
    );
    return listing ? [{ ...candidate, name: listing.name }] : [];
  });
  const rejected = symbols.filter(
    (ticker) => !verified.some((item) => item.ticker === ticker),
  );
  if (rejected.length)
    missingInfo.push(
      `Listings could not be verified as USD company shares on supported US exchanges: ${rejected.join(", ")}. They were excluded from the comparison.`,
    );
  const candidates = verified.filter((candidate) => {
    const listing = market?.listings.find(
      (item) => item.ticker === candidate.ticker,
    );
    if (
      discovered.profitabilityRequired &&
      !(
        typeof listing?.earningsPerShare === "number" &&
        listing.earningsPerShare > 0
      )
    )
      return false;
    if (discovered.sizePreference === "any") return true;
    const cap = listing?.marketCap;
    if (typeof cap !== "number") return false;
    switch (discovered.sizePreference) {
      case "small":
        return cap >= 300_000_000 && cap < 2_000_000_000;
      case "mid":
        return cap >= 2_000_000_000 && cap < 10_000_000_000;
      case "small_mid":
        return cap >= 300_000_000 && cap < 10_000_000_000;
      case "large":
        return cap >= 10_000_000_000;
    }
  });
  if (discovered.profitabilityRequired)
    screeningNotes.push(
      "Your profitability requirement was checked using positive reported earnings per share over the last twelve months; this does not guarantee future profits.",
    );
  if (discovered.sizePreference !== "any")
    screeningNotes.push(
      "Company size uses reported market value: small $300 million to $2 billion, mid-sized $2 billion to $10 billion, and large $10 billion or more. Companies outside your requested size or with missing size data were excluded.",
    );
  if (!candidates.length)
    missingInfo.push(
      verified.length
        ? "None of the discovered companies could be verified as meeting your profitability or company-size requirements. Refine the question or try another search."
        : "No company listings could be verified for this question. Try a more specific question or retry when market data is available.",
    );

  // Investigate companies separately: an initial discovery mention alone is
  // insufficient evidence for the final comparison.
  const comparisons = await Promise.allSettled(
    [
      candidates.slice(0, 2),
      candidates.slice(2, 4),
      candidates.slice(4, 6),
      candidates.slice(6, 8),
    ]
      .filter((batch) => batch.length)
      .map((batch) =>
        searchPublicResearch({
          ...scope,
          angle: "comparison",
          symbols: batch.map((candidate) => candidate.ticker),
        }),
      ),
  );
  const comparisonFindings = comparisons.flatMap((result) =>
    result.status === "fulfilled" ? result.value : [],
  );
  const publishingDomains = new Set(
    comparisonFindings.map((item) =>
      new URL(item.source.url).hostname.replace(/^www\./, ""),
    ),
  );
  if (comparisonFindings.length && publishingDomains.size < 2)
    missingInfo.push(
      "The closer comparison relies on a single publishing source. Cross-check the figures before acting on this research.",
    );
  if (
    candidates.length &&
    (!comparisonFindings.length ||
      comparisons.some((result) => result.status === "rejected"))
  )
    missingInfo.push(
      "Some company comparisons could not be completed. Missing business or valuation facts are not filled in with guesses.",
    );
  const observations = (market?.observations ?? []).filter((item) =>
    candidates.some((candidate) => candidate.ticker === item.price.ticker),
  );
  if (
    candidates.some(
      (candidate) =>
        !observations.some((item) => item.price.ticker === candidate.ticker),
    )
  )
    missingInfo.push(
      "Some current price data is missing. Company research can still be read, but a trade needs its own usable price.",
    );
  // Keep deeper evidence ahead of discovery notes within the report's budget.
  const findings = [
    ...comparisonFindings.slice(0, 16),
    ...observations.map((item) => item.finding),
    ...discovered.findings,
  ].slice(0, 30);
  const answer = comparisonFindings.length
    ? await answerStockQuestion({
        ...scope,
        candidates,
        findings,
        comparisonFindingCount: Math.min(comparisonFindings.length, 16),
      })
    : undefined;
  if (!answer?.companies.length)
    missingInfo.push(
      "There was not enough verified evidence to complete a company comparison. Review the retrieved findings or refine your question.",
    );
  const limitations = [...new Set(missingInfo)].slice(0, 5);
  return MarketResearchSchema.parse({
    kind: "stock_discovery",
    ...scope,
    checkedAt: new Date().toISOString(),
    status: !findings.length
      ? "unavailable"
      : limitations.length
        ? "limited"
        : "available",
    findings,
    prices: observations.map((item) => item.price),
    candidates,
    answer: answer
      ? {
          ...answer,
          limitations: [
            `This search examined ${candidates.length} verified US-listed companies found through your question and sector. It does not cover every stock, and only USD listings are supported.`,
            ...screeningNotes,
            ...answer.limitations,
          ].slice(0, 5),
        }
      : undefined,
    missingInfo: limitations,
  });
}
