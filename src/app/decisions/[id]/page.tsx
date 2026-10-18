import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { AppHeader } from "@/components/app-header";
import { DecisionSummary } from "@/components/decision-summary";
import { SimulationNotice } from "@/components/simulation-notice";
import { pageTitle } from "@/lib/config";
import { getDecision } from "@/server/db/decisions";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: pageTitle("Decision") };
export const dynamic = "force-dynamic";

export default async function DecisionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session.auth) redirect("/?auth_error=sign_in_required");
  const { id } = await params;
  const decision = await getDecision(session.auth.userId, id);
  if (!decision) notFound();

  return (
    <>
      <AppHeader active="Decisions" />
      <main className="mx-auto max-w-6xl px-5 py-6 sm:px-8">
        <SimulationNotice />
        <div className="mt-6">
          <DecisionSummary
            checks={decision.checks}
            outcome={decision.outcome}
            proposal={decision.proposal}
            simulation={decision.simulation}
          />
        </div>
        <p className="mt-5 text-xs text-slate-500">
          Mandate version {decision.mandateVersion} · Model {decision.model} ·{" "}
          {decision.createdAt.toLocaleString("en-CA")}
        </p>
      </main>
    </>
  );
}
