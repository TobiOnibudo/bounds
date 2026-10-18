import type { Proposal } from "@/domain/decision";
import type { PolicyCheck } from "@/domain/policy";
import type { Simulation } from "@/domain/portfolio";

function EvidenceList({ items, empty }: { items: string[]; empty: string }) {
  return items.length ? (
    <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-slate-700">
      {items.map((item, index) => (
        <li key={`${item}-${index}`}>{item}</li>
      ))}
    </ul>
  ) : (
    <p className="mt-3 text-sm text-slate-500">{empty}</p>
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
  const failed = checks.find((item) => !item.passed);
  const action = proposal.action === "none" ? "no action" : proposal.action;
  const headline = `Proposed: ${action}${proposal.ticker ? ` ${proposal.ticker}` : ""}. ${
    outcome === "allowed"
      ? "Allowed by every mandate check."
      : `Blocked${failed ? `: ${failed.detail}` : "."}`
  }`;

  return (
    <div className="space-y-6">
      <section className="boundary-panel boundary-accent">
        <p className="text-sm font-semibold tracking-[0.14em] text-emerald-800 uppercase">
          {outcome}
        </p>
        <h1 className="page-heading mt-3 max-w-4xl leading-tight">
          {headline}
        </h1>
        <p className="mt-5 max-w-3xl leading-7 text-slate-700">
          {proposal.rationale}
        </p>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="boundary-panel">
          <h2 className="section-heading">Evidence for</h2>
          <EvidenceList
            empty="No supporting evidence was supplied."
            items={proposal.evidenceFor}
          />
        </section>
        <section className="boundary-panel">
          <h2 className="section-heading">Evidence against</h2>
          <EvidenceList
            empty="No counter-evidence was supplied."
            items={proposal.evidenceAgainst}
          />
        </section>
        <section className="boundary-panel">
          <h2 className="section-heading">
            Uncertainty and missing information
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-700">
            {proposal.uncertainty}
          </p>
          <EvidenceList
            empty="No additional missing information listed."
            items={proposal.missingInfo}
          />
        </section>
        <section className="boundary-panel">
          <h2 className="section-heading">Alternatives considered</h2>
          <EvidenceList
            empty="No alternatives were supplied."
            items={proposal.alternativesConsidered}
          />
        </section>
      </div>

      <section className="boundary-panel overflow-x-auto">
        <table className="data-table">
          <caption className="section-heading mb-4 text-left">
            Policy checks
          </caption>
          <thead>
            <tr>
              <th>Rule</th>
              <th>Result</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            {checks.map((item) => (
              <tr key={item.id}>
                <td className="font-medium text-slate-950">
                  {item.id.replaceAll("_", " ")}
                </td>
                <td
                  className={item.passed ? "text-emerald-700" : "text-rose-700"}
                >
                  {item.passed ? "Pass" : "Fail"}
                </td>
                <td>{item.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="boundary-panel">
        <h2 className="section-heading">Before and after allocation</h2>
        {simulation ? (
          <div className="mt-5 grid gap-7 md:grid-cols-2">
            <AllocationList label="Before" simulation={simulation.before} />
            <AllocationList label="After" simulation={simulation.after} />
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-600">
            No hypothetical trade was available to simulate.
          </p>
        )}
      </section>
    </div>
  );
}

function AllocationList({
  label,
  simulation,
}: {
  label: string;
  simulation: Simulation["before"];
}) {
  return (
    <div>
      <h3 className="text-sm font-semibold">{label}</h3>
      <div className="mt-3 space-y-2">
        {simulation.allocations.map((item) => (
          <div className="flex justify-between text-sm" key={item.ticker}>
            <span>{item.ticker}</span>
            <span>{(item.weightBps / 100).toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
