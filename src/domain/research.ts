import { z } from "zod";

export const ResearchSourceSchema = z.object({
  title: z.string().max(300),
  url: z.url().refine((url) => new URL(url).protocol === "https:"),
});
export const MarketResearchSchema = z.object({
  kind: z.enum(["stock_discovery", "portfolio_review"]).optional(),
  sector: z.string().max(60),
  question: z.string().max(400),
  checkedAt: z.iso.datetime(),
  status: z.enum(["available", "limited", "unavailable"]),
  findings: z
    .array(
      z.object({ text: z.string().max(800), source: ResearchSourceSchema }),
    )
    .max(30),
  prices: z
    .array(
      z.object({
        ticker: z.string().max(10),
        priceCents: z.number().int().positive(),
        asOf: z.iso.datetime(),
        currency: z.literal("USD"),
      }),
    )
    .max(8),
  // Optional so previously saved research remains readable.
  candidates: z
    .array(
      z.object({
        ticker: z.string().max(10),
        name: z.string().max(200),
        source: ResearchSourceSchema,
      }),
    )
    .max(8)
    .optional(),
  missingInfo: z.array(z.string().max(300)).max(5),
  answer: z
    .object({
      summary: z.string().max(1000),
      sources: z.array(ResearchSourceSchema).max(5),
      companies: z
        .array(
          z.object({
            ticker: z.string().max(10),
            name: z.string().max(200),
            reason: z.string().max(600),
            risk: z.string().max(500),
            sources: z.array(ResearchSourceSchema).min(1).max(5),
          }),
        )
        .max(8),
      limitations: z.array(z.string().max(300)).max(5),
    })
    .optional(),
  portfolioFit: z
    .array(
      z.object({
        ticker: z.string().max(10),
        maxTradeValueUsd: z.number().nonnegative().nullable(),
        reasons: z.array(z.string().max(300)).max(5),
        priceNotice: z.string().max(300).optional(),
        rank: z.number().int().positive().max(8).optional(),
        researchRank: z.number().int().positive().max(8).optional(),
        status: z
          .enum(["research_only", "restricted", "needs_data"])
          .optional(),
        alreadyOwned: z.boolean().optional(),
        positionPct: z.number().min(0).max(100).nullable().optional(),
        sector: z.string().max(60).optional(),
        sectorExposurePct: z.number().min(0).max(100).optional(),
        notes: z.array(z.string().max(500)).max(8).optional(),
        sectorSource: ResearchSourceSchema.optional(),
      }),
    )
    .max(8)
    .optional(),
  portfolioRanking: z
    .object({
      summary: z.string().max(700),
      method: z.string().max(700),
      notes: z.array(z.string().max(500)).max(5),
      snapshotAt: z.iso.datetime(),
    })
    .optional(),
});
export type MarketResearch = z.infer<typeof MarketResearchSchema>;
export type ResearchSource = z.infer<typeof ResearchSourceSchema>;

export function citedFindings(
  text: string,
  citations: Array<ResearchSource & { start: number; end: number }>,
) {
  const findings: MarketResearch["findings"] = [];
  let cursor = 0;
  for (const citation of [...citations].sort((a, b) => a.start - b.start)) {
    if (
      citation.start < cursor ||
      citation.end > text.length ||
      citation.end <= citation.start
    )
      continue;
    const source = ResearchSourceSchema.safeParse(citation);
    const claim = (
      text
        .slice(cursor, citation.start)
        .split(/\n\s*\n/)
        .at(-1) ?? ""
    )
      .replace(/\*\*|^#+\s*/gm, "")
      .trim();
    if (source.success && /[a-z0-9]/i.test(claim)) {
      const chunks = claim.match(/[\s\S]{1,800}(?:\s|$)|\S{1,800}/g) ?? [claim];
      for (const chunk of chunks)
        findings.push({ text: chunk.trim(), source: source.data });
    }
    cursor = citation.end;
  }
  return findings.slice(0, 30);
}
