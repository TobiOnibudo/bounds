import { z } from "zod";
import { MarketResearchSchema } from "@/domain/research";

export const ProposalWireSchema = z.object({
  action: z.enum(["buy", "sell", "hold", "none"]),
  ticker: z.string().trim().min(1).max(10).nullable(),
  suggestedNotional: z.number().positive().finite().nullable(),
  rationale: z.string().max(1500),
  evidenceFor: z.array(z.string().max(300)).max(5),
  evidenceAgainst: z.array(z.string().max(300)).max(5),
  uncertainty: z.string().max(500),
  missingInfo: z.array(z.string().max(200)).max(5),
  alternativesConsidered: z.array(z.string().max(200)).max(5),
});

export const ProposalSchema = ProposalWireSchema.extend({
  research: MarketResearchSchema.optional(),
  researchEstimate: z
    .object({
      priceAsOf: z.iso.datetime(),
      notice: z.string().max(300),
    })
    .optional(),
  ticker: z.string().trim().min(1).max(10).nullable(),
  suggestedNotional: z.number().positive().finite().nullable(),
  rationale: z.string().max(1500),
  evidenceFor: z.array(z.string().max(300)).max(5),
  evidenceAgainst: z.array(z.string().max(300)).max(5),
  uncertainty: z.string().max(500),
  missingInfo: z.array(z.string().max(200)).max(5),
  alternativesConsidered: z.array(z.string().max(200)).max(5),
}).superRefine((proposal, context) => {
  const isTrade = proposal.action === "buy" || proposal.action === "sell";
  if (isTrade && (!proposal.ticker || proposal.suggestedNotional === null)) {
    context.addIssue({
      code: "custom",
      message: "Trade proposals require a ticker and suggested notional",
    });
  }
});

export type Proposal = z.infer<typeof ProposalSchema>;
