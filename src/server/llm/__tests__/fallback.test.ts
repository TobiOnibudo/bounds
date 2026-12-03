import { describe, expect, it } from "vitest";

import { ProposalSchema } from "@/domain/decision";
import { blockedProposal } from "@/server/llm/fallback";

describe("blocked model proposals", () => {
  it.each([
    "invalid_model_output",
    "model_refusal",
    "model_unavailable",
  ] as const)("creates a valid fail-closed record for %s", (reason) => {
    const proposal = blockedProposal(reason);
    expect(ProposalSchema.parse(proposal).action).toBe("none");
    expect(proposal.missingInfo).toEqual([proposal.rationale]);
    expect(proposal.missingInfo.join(" ")).not.toContain("model_");
    expect(proposal.alternativesConsidered).toContain("Do nothing");
  });
});
