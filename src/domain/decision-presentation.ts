import type { Proposal } from "@/domain/decision";
import type { MarketResearch } from "@/domain/research";

export function decisionPresentation(
  proposal: Pick<Proposal, "action" | "evidenceFor" | "missingInfo"> & {
    rationale?: string;
    researchEstimate?: { priceAsOf: string; notice: string };
    research?: Pick<MarketResearch, "kind" | "answer">;
  },
  outcome: "allowed" | "blocked" | "escalate",
) {
  if (proposal.research?.answer)
    return {
      tone: "research" as const,
      label: "Research ready",
      detail: proposal.research.answer.summary,
      action:
        "Read the company research and risks. Check portfolio fit separately before choosing a trade.",
    };
  const isTrade = proposal.action === "buy" || proposal.action === "sell";
  if (!isTrade) {
    const needsInfo =
      proposal.action === "none" || proposal.evidenceFor.length === 0;
    const missingExplanation = proposal.missingInfo
      .find(
        (text) =>
          text.trim() && !/^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/i.test(text.trim()),
      )
      ?.trim();
    const explanation =
      (needsInfo ? missingExplanation : undefined) ||
      proposal.rationale?.trim();
    return {
      tone: "escalate" as const,
      label: needsInfo ? "More information needed" : "No change suggested",
      detail:
        explanation ||
        (needsInfo
          ? "There is not enough information to suggest a trade. This is not a recommendation to hold."
          : "No portfolio change was suggested from the available account data."),
      action: needsInfo
        ? "Review the missing information, or enter your own trade to check."
        : "Review the reasons, or check a trade you have in mind.",
    };
  }
  if (proposal.researchEstimate)
    return {
      tone: "escalate" as const,
      label: "Research idea",
      detail: `Last reported price: ${proposal.researchEstimate.priceAsOf.slice(0, 16).replace("T", " ")} UTC. Update the price before checking this trade.`,
      action:
        "Review the research, then check the trade with an updated price.",
    };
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
