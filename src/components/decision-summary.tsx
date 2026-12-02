"use client";

import { useState } from "react";
import { ShieldCheck, ShieldX, TriangleAlert } from "lucide-react";

import type { Proposal } from "@/domain/decision";
import type { PolicyCheck } from "@/domain/policy";
import type { Simulation } from "@/domain/portfolio";
import { PagedText } from "@/components/workspace-controls";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

function outcomeCopy(outcome: "allowed" | "blocked" | "escalate") {
  if (outcome === "allowed") {
    return {
      label: "Accepted",
      detail: "Every active guardrail passed. This trade is safe to consider.",
      action: "You can proceed with your own review.",
      icon: ShieldCheck,
    };
  }
  if (outcome === "escalate") {
    return {
      label: "Needs review",
      detail: "This proposal needs a closer review.",
      action: "Resolve the open questions before acting.",
      icon: TriangleAlert,
    };
  }
  return {
    label: "Blocked",
    detail: "One or more guardrails rejected this trade.",
    action: "Resolve failed guardrails before placing this trade.",
    icon: ShieldX,
  };
}

function tradeTitle(proposal: Proposal) {
  if (proposal.action === "none") return "No trade proposed";
  if (proposal.action === "hold") return "Hold current positions";
  return `${proposal.action === "buy" ? "Buy" : "Sell"} ${proposal.ticker ?? ""}`;
}

function impactText(simulation: Simulation | null) {
  if (!simulation) return "Portfolio impact is unavailable for this decision.";
  const before = new Map(
    simulation.before.allocations.map((item) => [item.ticker, item.weightBps]),
  );
  const after = new Map(
    simulation.after.allocations.map((item) => [item.ticker, item.weightBps]),
  );
  const tickers = new Set([...before.keys(), ...after.keys()]);
  const changes = [...tickers].map((ticker) => {
    const oldWeight = before.get(ticker) ?? 0;
    const newWeight = after.get(ticker) ?? 0;
    const difference = (newWeight - oldWeight) / 100;
    return `${ticker}: ${(oldWeight / 100).toFixed(1)}% to ${(newWeight / 100).toFixed(1)}% (${difference > 0 ? "+" : ""}${difference.toFixed(1)} points).`;
  });
  return [
    "Hypothetical change if this trade is made.",
    `Cash: ${money.format(simulation.cashBeforeCents / 100)} before; ${money.format(simulation.cashAfterCents / 100)} remaining.`,
    ...changes,
  ].join(" ");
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
  const [activeSection, setActiveSection] = useState(0);
  const status = outcomeCopy(outcome);
  const failedChecks = checks.filter((item) => !item.passed);
  const sections = [
    {
      label: "Rationale",
      title: "Why this recommendation",
      text: `${status.detail} ${proposal.rationale}`,
    },
    {
      label: "Evidence",
      title: "What supports it",
      text:
        proposal.evidenceFor.join(" • ") ||
        "No supporting evidence was recorded.",
    },
    {
      label: "Cautions",
      title: "What to keep in mind",
      text:
        [
          proposal.uncertainty,
          ...proposal.evidenceAgainst,
          proposal.missingInfo.length
            ? `Still needed: ${proposal.missingInfo.join(" • ")}`
            : "",
        ]
          .filter(Boolean)
          .join(" • ") || "No cautions or missing information were recorded.",
    },
    {
      label: "Alternatives",
      title: "Alternatives considered",
      text:
        proposal.alternativesConsidered.join(" • ") ||
        "No alternatives were recorded.",
    },
    {
      label: "Guardrails",
      title: "Guardrail results",
      text: [
        `${failedChecks.length} of ${checks.length} rules need attention.`,
        ...checks.map(
          (check) =>
            `${check.id.replaceAll("_", " ")}: ${check.passed ? "Passed" : "Failed"}. ${check.detail}`,
        ),
      ].join(" "),
    },
    {
      label: "Impact",
      title: "Portfolio impact",
      text: impactText(simulation),
    },
  ];
  const section = sections[activeSection]!;

  return (
    <div className="decision-workspace grid min-h-0 content-start gap-3">
      <section
        className={`decision-hero is-${outcome} !rounded-xl !p-3`}
        aria-label="Trade verdict"
      >
        <div className="flex items-center gap-2.5">
          <status.icon aria-hidden="true" className="shrink-0" size={25} />
          <h1 className="font-serif text-2xl leading-7 font-semibold tracking-tight">
            {status.label}
          </h1>
          <p className="ml-auto text-right text-xs font-semibold break-words">
            {tradeTitle(proposal)}
            {proposal.suggestedNotional !== null ? (
              <span className="block font-normal">
                {money.format(proposal.suggestedNotional)}
              </span>
            ) : null}
          </p>
        </div>
        <p className="mt-2 border-t border-current/15 pt-2 text-xs leading-4 font-medium">
          {status.action}
        </p>
      </section>
      <nav
        aria-label="Decision details"
        className="section-switch grid grid-cols-3 gap-1 sm:grid-cols-6"
      >
        {sections.map((item, index) => (
          <button
            key={item.label}
            type="button"
            aria-pressed={activeSection === index}
            aria-controls="decision-detail-content"
            onClick={() => setActiveSection(index)}
            className="min-h-7 rounded-md px-1 py-1 text-xs font-medium"
          >
            {item.label}
          </button>
        ))}
      </nav>
      <section
        id="decision-detail-content"
        aria-labelledby="decision-detail-heading"
        className="detail-body rounded-xl border border-slate-200 bg-white p-4 sm:p-6"
      >
        <h2
          id="decision-detail-heading"
          className="mb-3 font-serif text-xl leading-tight font-semibold tracking-tight"
        >
          {section.title}
        </h2>
        <PagedText
          key={activeSection}
          text={section.text}
          pageSize={140}
          widePageSize={700}
        />
      </section>
    </div>
  );
}
