import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { AppHeader } from "@/components/app-header";
import { DecisionSummary } from "@/components/decision-summary";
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
    <div className="app-shell">
      <AppHeader active="Decisions" />
      <main className="workspace-page grid min-h-0 grid-rows-[minmax(0,1fr)_auto] gap-2">
        <DecisionSummary
          checks={decision.checks}
          outcome={decision.outcome}
          proposal={decision.proposal}
          simulation={decision.simulation}
        />
        <p className="text-[10px] leading-4 text-slate-500">
          Mandate version {decision.mandateVersion} ·{" "}
          {decision.createdAt.toLocaleString("en-CA")}
        </p>
      </main>
    </div>
  );
}
