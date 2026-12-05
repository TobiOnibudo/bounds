import { describe, expect, it } from "vitest";
import {
  rankResearchForPortfolio,
  type SectorExposure,
} from "@/domain/portfolio-research-ranking";
import { MarketResearchSchema, type MarketResearch } from "@/domain/research";
import { stockResearchProposal } from "@/domain/stock-discovery";
import type { Mandate, PortfolioSnapshot } from "@/domain/types";

const now = new Date("2026-12-05T20:00:00Z");
const source = {
  title: "Public company filing",
  url: "https://example.com/filing",
};
const symbols = ["MSFT", "AAPL", "JNJ"];
const research: MarketResearch = {
  kind: "stock_discovery",
  sector: "All sectors",
  question: "Give me stock suggestions.",
  checkedAt: now.toISOString(),
  status: "available",
  findings: [],
  missingInfo: [],
  prices: [],
  candidates: symbols.map((ticker) => ({ ticker, name: ticker, source })),
  answer: {
    summary: "Compare these supported companies and their business risks.",
    sources: [source],
    limitations: [],
    companies: symbols.map((ticker) => ({
      ticker,
      name: ticker,
      reason: "A supported business case.",
      risk: "A specific business risk.",
      sources: [source],
    })),
  },
};
const snapshot: PortfolioSnapshot = {
  fetchedAt: now.toISOString(),
  sourceSyncedAt: null,
  cashCents: 100_000,
  positions: [
    { ticker: "MSFT", quantity: "30", priceCents: 10_000 },
    { ticker: "SPY", quantity: "60", priceCents: 10_000 },
  ],
};
const mandate: Mandate = {
  maxPositionPct: 25,
  minCashReservePct: 10,
  maxOrderNotionalCents: 100_000,
  excludedTickers: [],
  allowedActions: ["buy", "sell"],
};
const sectors: Record<string, SectorExposure> = {
  MSFT: { kind: "company", weights: { technology: 1 }, source },
  AAPL: { kind: "company", weights: { technology: 1 }, source },
  JNJ: { kind: "company", weights: { healthcare: 1 }, source },
  SPY: {
    kind: "fund",
    weights: { technology: 0.4, healthcare: 0.1, financialservices: 0.2 },
    source,
  },
};
function rank(
  overrides: Partial<Parameters<typeof rankResearchForPortfolio>[0]> = {},
) {
  return rankResearchForPortfolio({
    research,
    snapshot,
    mandate,
    now,
    freshnessMinutes: 15,
    sectors,
    ...overrides,
  });
}
const order = (result: MarketResearch) =>
  result.answer?.companies.map((company) => company.ticker);

describe("portfolio-aware research ranking", () => {
  it("uses direct and fund sector exposure, then existing holdings, before business-order ties", () => {
    const result = rank();
    expect(order(result)).toEqual(["JNJ", "AAPL", "MSFT"]);
    expect(
      result.portfolioFit?.find((fit) => fit.ticker === "MSFT"),
    ).toMatchObject({
      alreadyOwned: true,
      positionPct: 30,
      sectorExposurePct: 54,
      rank: 3,
      researchRank: 1,
    });
    expect(result.portfolioFit?.[0]?.sectorExposurePct).toBe(6);
    expect(result.portfolioFit?.[0]?.notes?.join(" ")).toContain(
      "at least 6.0%",
    );
    expect(result.portfolioFit?.[0]?.notes?.join(" ")).toContain("indirectly");
    expect(result.portfolioRanking?.notes.join(" ")).toContain("18.0%");
    expect(MarketResearchSchema.safeParse(result).success).toBe(true);
    expect(order(research)).toEqual(symbols); // Do not mutate saved evidence.
  });
  it("never blocks or changes research ranking because cash or amount rules prevent a trade", () => {
    const result = rank({
      snapshot: { ...snapshot, cashCents: 0 },
      mandate: {
        ...mandate,
        maxOrderNotionalCents: 0,
        maxPositionPct: 1,
        minCashReservePct: 100,
        allowedActions: [],
      },
    });
    expect(order(result)).toEqual(order(rank()));
    expect(result.answer?.companies).toHaveLength(3);
    expect(
      result.portfolioFit?.every((fit) => fit.status === "research_only"),
    ).toBe(true);
    expect(result.portfolioRanking?.notes.join(" ")).toContain("do not block");
    expect(
      result.portfolioFit?.flatMap((fit) => fit.notes ?? []).join(" "),
    ).not.toMatch(/no cash|outside.*rules|limit of/i);
    expect(stockResearchProposal(result).action).toBe("none");
    expect(stockResearchProposal(result).rationale).toBe(
      result.portfolioRanking?.summary,
    );
  });
  it("does not require a trade price to show or rank company ideas", () => {
    expect(research.prices).toEqual([]);
    expect(order(rank())).toEqual(["JNJ", "AAPL", "MSFT"]);
  });
  it("keeps the requested sector while preferring a new direct holding within it", () => {
    const result = rank({
      research: {
        ...research,
        sector: "Technology",
        answer: {
          ...research.answer!,
          companies: research.answer!.companies.slice(0, 2),
        },
      },
    });
    expect(order(result)).toEqual(["AAPL", "MSFT"]);
    expect(result.sector).toBe("Technology");
  });
  it("keeps excluded stocks visible for research but places them last", () => {
    const result = rank({
      mandate: { ...mandate, excludedTickers: [" jnj "] },
    });
    expect(order(result)).toEqual(["AAPL", "MSFT", "JNJ"]);
    expect(result.portfolioFit?.[2]?.status).toBe("restricted");
    expect(result.portfolioFit?.[2]?.notes?.join(" ")).toContain(
      "remains visible",
    );
    expect(
      order(
        rank({
          mandate: {
            ...mandate,
            excludedTickers: ["JNJ"],
            enabledRules: {
              restricted: false,
              exposure: true,
              order: true,
              cash: true,
            },
          },
        }),
      ),
    ).toEqual(["JNJ", "AAPL", "MSFT"]);
  });
  it("treats missing sector metadata conservatively without claiming diversification", () => {
    const result = rank({
      sectors: { MSFT: sectors.MSFT!, AAPL: sectors.AAPL! },
    });
    expect(order(result)).toEqual(["AAPL", "MSFT", "JNJ"]);
    expect(
      result.portfolioFit
        ?.find((fit) => fit.ticker === "JNJ")
        ?.notes?.join(" "),
    ).toContain("could not be checked");
    expect(result.portfolioRanking?.notes.join(" ")).toContain("unknown");
  });
  it("preserves public research order when portfolio data is stale or incomplete", () => {
    const stale = rank({
      snapshot: { ...snapshot, fetchedAt: "2026-12-04T20:00:00Z" },
    });
    expect(order(stale)).toEqual(symbols);
    expect(stale.portfolioRanking?.summary).toContain("could not be ranked");
    expect(
      stale.portfolioFit?.every((fit) => fit.status === "needs_data"),
    ).toBe(true);
    expect(order(rank({ snapshot: { ...snapshot, cashCents: null } }))).toEqual(
      symbols,
    );
  });
  it("does not mistake zero positions for ownership and combines repeated holdings", () => {
    const result = rank({
      snapshot: {
        ...snapshot,
        positions: [
          ...snapshot.positions,
          { ticker: "aapl", quantity: "0", priceCents: 10_000 },
          { ticker: "msft", quantity: "10", priceCents: 10_000 },
        ],
      },
    });
    expect(
      result.portfolioFit?.find((fit) => fit.ticker === "AAPL")?.alreadyOwned,
    ).toBe(false);
    expect(
      result.portfolioFit?.find((fit) => fit.ticker === "MSFT")?.positionPct,
    ).toBeCloseTo(36.36, 1);
  });
  it("adds no personalized verdict to an unavailable research answer", () => {
    const result = rank({ research: { ...research, answer: undefined } });
    expect(result.portfolioRanking).toBeUndefined();
  });
});
