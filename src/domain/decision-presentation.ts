import type { Proposal } from "@/domain/decision";

export function decisionPresentation(
  proposal: Pick<Proposal, "action" | "evidenceFor" | "missingInfo">,
  outcome: "allowed" | "blocked" | "escalate",
) {
  const isTrade = proposal.action === "buy" || proposal.action === "sell";
  if (!isTrade) {
    const needsInfo =
      proposal.action === "none" || proposal.evidenceFor.length === 0;
    return {
      tone: "escalate" as const,
      label: needsInfo ? "More information needed" : "No change suggested",
      detail: needsInfo
        ? "There is not enough information to suggest a trade. This is not a recommendation to hold."
        : "No portfolio change was suggested from the available account data.",
      action: needsInfo
        ? "Review the missing information, or enter your own trade to check."
        : "Review the reasons, or check a trade you have in mind.",
    };
  }
  if (outcome === "allowed")
    return {
      tone: "allowed" as const,
      label: "Fits your rules",
      detail: "Every active rule passed. This trade fits your rules.",
      action: "Review the reasons and impact before you decide.",
    };
  if (outcome === "escalate")
    return {
      tone: "escalate" as const,
      label: "Needs review",
      detail: "This trade needs a closer review.",
      action: "Resolve the open questions before acting.",
    };
  return {
    tone: "blocked" as const,
    label: "Outside your rules",
    detail: "This trade does not meet one or more of your rules.",
    action: "Review the failed checks before deciding what to change.",
  };
}
