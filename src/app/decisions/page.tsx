import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppHeader } from "@/components/app-header";
import { PagedTable } from "@/components/workspace-controls";
import { pageTitle } from "@/lib/config";
import { decisionPresentation } from "@/domain/decision-presentation";
import { listDecisions } from "@/server/db/decisions";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: pageTitle("Decisions") };
export const dynamic = "force-dynamic";

export default async function DecisionsPage() {
  const session = await getSession();
  if (!session.auth) redirect("/?auth_error=sign_in_required");
  const records = await listDecisions(session.auth.userId);

  return (
    <div className="app-shell">
      <AppHeader active="Decisions" />
      <main className="workspace-page history-workspace">
        <h1 className="page-heading">Decision history</h1>
        <p className="mt-3 max-w-2xl leading-7 text-slate-600">
          Your latest checks and research, with the portfolio data and rules
          used at the time.
        </p>
        <section className="boundary-panel mt-4">
          {records.length ? (
            <PagedTable
              label="Decision history"
              headings={["Time", "Action", "Ticker", "Outcome"]}
              rows={records.map((record) => (
                <tr key={record.id}>
                  <td>
                    <Link
                      className="font-medium text-emerald-900"
                      href={`/decisions/${record.id}`}
                    >
                      {record.createdAt.toLocaleString("en-CA")}
                    </Link>
                  </td>
                  <td className="capitalize">{record.proposal.action}</td>
                  <td>
                    {record.proposal.ticker && record.proposal.ticker !== "null"
                      ? record.proposal.ticker
                      : "—"}
                  </td>
                  <td>
                    {
                      decisionPresentation(record.proposal, record.outcome)
                        .label
                    }
                  </td>
                </tr>
              ))}
            />
          ) : (
            <div className="py-14 text-center">
              <h2 className="section-heading">No decisions yet</h2>
              <p className="mt-2 text-sm text-slate-600">
                Enter a trade from your portfolio to check it against your
                rules.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
