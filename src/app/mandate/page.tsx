import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppHeader } from "@/components/app-header";
import { MandateForm } from "@/components/mandate-form";
import { pageTitle } from "@/lib/config";
import { getActiveMandate } from "@/server/db/mandates";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: pageTitle("Rules") };
export const dynamic = "force-dynamic";

export default async function MandatePage() {
  const session = await getSession();
  if (!session.auth) redirect("/?auth_error=sign_in_required");
  const mandate = await getActiveMandate(session.auth.userId);

  return (
    <>
      <AppHeader active="Mandate" />
      <main className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
        <section className="boundary-panel boundary-accent">
          <h1 className="page-heading">Decision rules</h1>
          <p className="mt-4 max-w-2xl leading-7 text-slate-600">
            Set the boundaries Bounds uses when it evaluates a proposed trade.
            You can change these anytime; past decisions keep the rules they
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
