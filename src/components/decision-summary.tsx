import type { Proposal } from "@/domain/decision";
import type { PolicyCheck } from "@/domain/policy";
import type { Simulation } from "@/domain/portfolio";
import { Check, ShieldCheck, ShieldX, TriangleAlert } from "lucide-react";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

function EvidenceList({ items }: { items: string[] }) {
  return (
    <ul className="decision-list">
      {items.map((item, index) => (
        <li key={`${item}-${index}`}>{item}</li>
      ))}
    </ul>
  );
}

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
    action: "Do not place this trade until the failed guardrails are resolved.",
    icon: ShieldX,
  };
}

function tradeTitle(proposal: Proposal) {
  if (proposal.action === "none") return "No trade proposed";
  if (proposal.action === "hold") return "Hold current positions";
  return `${proposal.action === "buy" ? "Buy" : "Sell"} ${proposal.ticker ?? ""}`;
}

function AllocationImpact({ simulation }: { simulation: Simulation }) {
  const before = new Map(
    simulation.before.allocations.map((item) => [item.ticker, item.weightBps]),
  );
  const changes = simulation.after.allocations
    .map((item) => ({
      ticker: item.ticker,
      before: before.get(item.ticker) ?? 0,
      after: item.weightBps,
    }))
    .filter((item) => item.before !== item.after)
    .sort(
      (a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before),
    );

  return (
    <div className="impact-list">
      {changes.slice(0, 4).map((item) => {
        const difference = (item.after - item.before) / 100;
        return (
          <div className="impact-row" key={item.ticker}>
            <span className="font-medium text-slate-950">{item.ticker}</span>
            <span>
              {(item.before / 100).toFixed(1)}%{" "}
              <span aria-hidden="true">→</span> {(item.after / 100).toFixed(1)}%
            </span>
            <strong
              className={difference > 0 ? "text-emerald-800" : "text-slate-700"}
            >
              {difference > 0 ? "+" : ""}
              {difference.toFixed(1)} pts
            </strong>
          </div>
        );
      })}
    </div>
  );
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
  const status = outcomeCopy(outcome);
  const failedChecks = checks.filter((item) => !item.passed);
  const suggestedAmount = proposal.suggestedNotional
    ? money.format(proposal.suggestedNotional)
    : null;

  return (
    <div className="space-y-6">
      <section className={`decision-hero is-${outcome}`}>
        <div className="decision-verdict">
          <status.icon
            aria-hidden="true"
            className="decision-verdict-icon"
            size={34}
            strokeWidth={2.1}
          />
          <div>
            <p className="decision-status">Trade verdict</p>
            <h1>{status.label}</h1>
          </div>
        </div>
        <div className="mt-7 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="decision-trade">{tradeTitle(proposal)}</p>
            <p className="mt-3 max-w-2xl text-base leading-7 text-slate-700">
              {status.detail}
            </p>
          </div>
          {suggestedAmount ? (
            <div className="decision-notional">
              <span>Proposed amount</span>
              <strong>{suggestedAmount}</strong>
            </div>
          ) : null}
        </div>
        <p className="decision-next-step">{status.action}</p>
      </section>

      <div className="decision-layout">
        <section className="decision-main">
          <div>
            <h2 className="section-heading">Why this is the recommendation</h2>
            <p className="decision-rationale">{proposal.rationale}</p>
          </div>

          {proposal.evidenceFor.length ? (
            <section className="decision-section">
              <h2 className="text-base font-semibold text-slate-950">
                What supports it
              </h2>
              <EvidenceList items={proposal.evidenceFor} />
            </section>
          ) : null}

          {proposal.evidenceAgainst.length ||
          proposal.uncertainty ||
          proposal.missingInfo.length ? (
            <section className="decision-section decision-caution">
              <h2 className="text-base font-semibold text-slate-950">
                What to keep in mind
              </h2>
              {proposal.uncertainty ? (
                <p className="mt-3 text-sm leading-6 text-slate-700">
                  {proposal.uncertainty}
                </p>
              ) : null}
              {proposal.evidenceAgainst.length ? (
                <EvidenceList items={proposal.evidenceAgainst} />
              ) : null}
              {proposal.missingInfo.length ? (
                <p className="mt-4 text-sm leading-6 text-slate-600">
                  Still needed: {proposal.missingInfo.join(" · ")}
                </p>
              ) : null}
            </section>
          ) : null}

          {proposal.alternativesConsidered.length ? (
            <section className="decision-section">
              <h2 className="text-base font-semibold text-slate-950">
                Alternatives considered
              </h2>
              <EvidenceList items={proposal.alternativesConsidered} />
            </section>
          ) : null}
        </section>

        <aside className="decision-aside">
          <section className="decision-aside-panel">
            <h2 className="text-base font-semibold text-slate-950">
              Guardrail results
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {failedChecks.length
                ? `${failedChecks.length} of ${checks.length} rules need attention.`
                : `${checks.length} rules checked. All clear.`}
            </p>
            {failedChecks.length ? (
              <ul className="mt-4 space-y-3">
                {failedChecks.map((item) => (
                  <li className="rule-failure" key={item.id}>
                    <strong>{item.id.replaceAll("_", " ")}</strong>
                    <span>{item.detail}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rule-pass">
                <Check
                  aria-hidden="true"
                  className="rule-pass-icon"
                  size={16}
                  strokeWidth={3}
                />
                No guardrails were triggered.
              </div>
            )}
          </section>

          {simulation ? (
            <section className="decision-aside-panel">
              <h2 className="text-base font-semibold text-slate-950">
                Portfolio impact
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Hypothetical change if this trade is made.
              </p>
              <div className="mt-4 flex items-end justify-between gap-4 border-b border-slate-200 pb-4">
                <span className="text-sm text-slate-600">Cash remaining</span>
                <strong className="font-serif text-xl tracking-tight text-slate-950">
                  {money.format(simulation.cashAfterCents / 100)}
                </strong>
              </div>
              <AllocationImpact simulation={simulation} />
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
