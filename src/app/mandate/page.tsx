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
    <>
      <AppHeader active="Mandate" />
      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <section className="boundary-panel boundary-accent">
          <h1 className="page-heading">Your trade guardrails</h1>
          <p className="mt-4 max-w-2xl leading-7 text-slate-600">
            Configure separate protections for exposure, cash, order size, and
            restricted symbols. Past decisions keep the exact guardrails they
            were evaluated against.
          </p>
          <MandateForm
            initial={mandate?.config ?? null}
            version={mandate?.version ?? null}
          />
        </section>
      </main>
    </>
  );
}
