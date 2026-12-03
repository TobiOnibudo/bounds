import type { Proposal } from "@/domain/decision";
import type { ProposalError } from "@/server/llm/propose-trade";

export function blockedProposal(error: ProposalError): Proposal {
  const reasons: Record<ProposalError, string> = {
    invalid_model_output: "The response was incomplete. Please try again.",
    model_refusal:
      "Bounds could not create an idea for this request. Try a more specific question.",
    model_unavailable: "The research service is unavailable. Please try again.",
  };

  return {
    action: "none",
    ticker: null,
    suggestedNotional: null,
    rationale: reasons[error],
    evidenceFor: [],
    evidenceAgainst: [],
    uncertainty: "No supported trade idea is available.",
    missingInfo: [reasons[error]],
    alternativesConsidered: ["Do nothing"],
  };
}
