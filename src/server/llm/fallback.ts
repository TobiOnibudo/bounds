import type { Proposal } from "@/domain/decision";
import type { ProposalError } from "@/server/llm/propose-trade";

export function blockedProposal(error: ProposalError): Proposal {
  const reasons: Record<ProposalError, string> = {
    invalid_model_output:
      "The model response did not match the required proposal contract.",
    model_refusal: "The model declined to produce a proposal.",
    model_unavailable: "The model was unavailable after a bounded retry.",
  };

  return {
    action: "none",
    ticker: null,
    suggestedNotional: null,
    rationale: reasons[error],
    evidenceFor: [],
    evidenceAgainst: [],
    uncertainty: "No model proposal is available.",
    missingInfo: [error],
    alternativesConsidered: ["Do nothing"],
  };
}
