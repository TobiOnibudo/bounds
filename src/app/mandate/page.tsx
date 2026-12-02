import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppHeader } from "@/components/app-header";
import { MandateForm } from "@/components/mandate-form";
import { pageTitle } from "@/lib/config";
import { getActiveMandate } from "@/server/db/mandates";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: pageTitle("Guardrails") };
export const dynamic = "force-dynamic";

export default async function MandatePage() {
  const session = await getSession();
  if (!session.auth) redirect("/?auth_error=sign_in_required");
  const mandate = await getActiveMandate(session.auth.userId);

  return (
    <div className="app-shell">
      <AppHeader active="Rules" />
      <main className="workspace-page rules-workspace">
        <section className="boundary-panel boundary-accent">
          <h1 className="page-heading">Your trade guardrails</h1>
          <MandateForm
            initial={mandate?.config ?? null}
            version={mandate?.version ?? null}
          />
        </section>
      </main>
    </div>
  );
}
