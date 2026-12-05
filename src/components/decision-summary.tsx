"use client";

import { ShieldCheck, ShieldX, TriangleAlert } from "lucide-react";
import type { Proposal } from "@/domain/decision";
import { decisionPresentation } from "@/domain/decision-presentation";
import { POLICY_CHECK_LABELS, type PolicyCheck } from "@/domain/policy";
import type { Simulation } from "@/domain/portfolio";
import { PagedText } from "@/components/workspace-controls";
import { DetailDialog } from "@/components/detail-dialog";
import { ResearchSummary } from "@/components/research-summary";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

function excerpt(text: string, limit = 100) {
  if (text.length <= limit) return text;
  return `${text.slice(0, limit).replace(/\s+\S*$/, "")}...`;
}

export function DecisionSummary({
  proposal,
  checks,
  outcome,
  simulation,
}: {
  proposal: Proposal;
  checks: PolicyCheck[];
  outcome: "allowed" | "blocked" | "escalate";
  simulation: Simulation | null;
}) {
  const status = decisionPresentation(proposal, outcome);
  const Icon =
    status.tone === "allowed"
      ? ShieldCheck
      : status.tone === "blocked"
        ? ShieldX
        : TriangleAlert;
  const isTrade = proposal.action === "buy" || proposal.action === "sell";
  const skipped = checks.filter(
    (check) =>
      check.status === "not_run" ||
      (!check.status &&
        (check.detail.startsWith("Not applicable") ||
          check.detail.startsWith("Disabled"))),
  );
  const evaluated = checks.filter((check) => !skipped.includes(check));
  const failed = evaluated.filter((check) => !check.passed);
  const checkText = [
    `${evaluated.length - failed.length} passed. ${failed.length} failed. ${skipped.length} not run.`,
    ...evaluated.map(
      (check) =>
        `${POLICY_CHECK_LABELS[check.id]}: ${check.passed ? "Passed" : "Failed"}. ${check.detail}`,
    ),
    skipped.length
      ? `Not run: ${skipped.map((check) => POLICY_CHECK_LABELS[check.id]).join(", ")}. ${isTrade ? "These rules were disabled." : "No trade was proposed, so trade-specific checks were not applied."}`
      : "",
  ].join(" ");
  const researchText = [
    proposal.rationale,
    ...(proposal.researchEstimate ? [status.detail] : []),
    `Supporting facts: ${proposal.evidenceFor.join("; ") || "No supporting facts were recorded."}`,
    `Cautions: ${[proposal.uncertainty, ...proposal.evidenceAgainst].filter(Boolean).join("; ") || "None recorded."}`,
    `Missing inputs: ${proposal.missingInfo.join("; ") || "None recorded."}`,
    `Alternatives: ${proposal.alternativesConsidered.join("; ") || "None recorded."}`,
  ].join("\n\n");
  const impactText = simulation
    ? [
        `Cash before: ${money.format(simulation.cashBeforeCents / 100)}. Cash after: ${money.format(simulation.cashAfterCents / 100)}.`,
        ...simulation.after.allocations.map((item) => {
          const before =
            simulation.before.allocations.find(
              (previous) => previous.ticker === item.ticker,
            )?.weightBps ?? 0;
          return `${item.ticker}: ${(before / 100).toFixed(1)}% before, ${(item.weightBps / 100).toFixed(1)}% after.`;
        }),
        "These estimates use the price entered or reported for this review. The price you actually pay may differ.",
      ].join(" ")
    : isTrade
      ? "Portfolio impact could not be calculated with the available trade data."
      : "No trade was proposed, so no portfolio change was simulated.";

  if (proposal.research)
    return (
      <ResearchSummary
        research={proposal.research}
        explanation={researchText}
        checkText={checkText}
        impactText={impactText}
        tradeDescription={
          isTrade
            ? `${proposal.action === "buy" ? "Buy" : "Sell"} ${proposal.ticker}${proposal.suggestedNotional !== null ? ` | ${money.format(proposal.suggestedNotional)}` : ""}`
            : undefined
        }
      />
    );

  return (
    <div className="decision-workspace">
      <section
        className={`decision-hero is-${status.tone}`}
        aria-label="Trade verdict"
      >
        <div className="decision-verdict">
          <Icon aria-hidden="true" size={25} />
          <h1>{status.label}</h1>
        </div>
        {isTrade ? (
          <p className="decision-trade">
            {proposal.action === "buy" ? "Buy" : "Sell"} {proposal.ticker}
            {proposal.suggestedNotional !== null
              ? ` · ${money.format(proposal.suggestedNotional)}`
              : ""}
          </p>
        ) : null}
      </section>
      <div className="decision-overview">
        <section className="analysis-card analysis-reason">
          <h2>Why this result</h2>
          <p>
            {isTrade && proposal.researchEstimate
              ? `${proposal.rationale.trim() ? `${excerpt(proposal.rationale, 50)} ` : ""}${status.detail}`
              : excerpt(
                  !isTrade
                    ? status.detail
                    : (failed[0]?.detail ?? proposal.rationale),
                )}
          </p>
          <DetailDialog
            title="Reasoning and evidence"
            label="Read reasoning, evidence and cautions"
          >
            <PagedText text={researchText} pageSize={220} widePageSize={1100} />
          </DetailDialog>
        </section>
        <section className="analysis-card analysis-checks">
          <h2>Rule checks</h2>
          <p className="check-counts">
            <span>
              <strong>{evaluated.length - failed.length}</strong> passed
            </span>
            <span>
              <strong>{failed.length}</strong> failed
            </span>
            <span>
              <strong>{skipped.length}</strong> not run
            </span>
          </p>
          <DetailDialog title="Rule check results" label="Review checks">
            <PagedText text={checkText} pageSize={220} widePageSize={1100} />
          </DetailDialog>
        </section>
        <section className="analysis-card analysis-impact">
          <h2>Portfolio impact</h2>
          <p>
            {simulation
              ? `Cash remaining: ${money.format(simulation.cashAfterCents / 100)}`
              : isTrade
                ? "Calculation unavailable"
                : "No change simulated"}
          </p>
          <DetailDialog title="Portfolio impact" label="View impact">
            <PagedText text={impactText} pageSize={220} widePageSize={1100} />
          </DetailDialog>
        </section>
      </div>
    </div>
  );
}
