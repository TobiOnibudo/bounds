import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppHeader } from "@/components/app-header";
import { pageTitle } from "@/lib/config";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: pageTitle("Data settings") };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getSession();
  if (!session.auth) redirect("/?auth_error=sign_in_required");

  return (
    <div className="app-shell">
      <AppHeader active="Settings" />
      <main className="workspace-page settings-workspace">
        <section className="boundary-panel border-rose-200">
          <h1 className="page-heading">Delete my data</h1>
          <p className="mt-5 leading-7 text-slate-700">
            This permanently removes your normalized portfolio snapshots,
            mandate versions, decision history, pause state, audit events, and
            local Bounds user record. It also revokes the SnapTrade refresh
            token when possible.
          </p>
          <p className="mt-3 text-sm text-slate-600">
            A receipt with no user identifier is retained only to prove that the
            protected deletion path completed.
          </p>
          <form action="/api/user/delete" className="mt-7" method="post">
            <button
              className="inline-flex min-h-11 items-center justify-center rounded border border-rose-700 bg-rose-700 px-4 text-sm font-semibold text-white hover:bg-rose-800"
              type="submit"
            >
              Permanently delete my data
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
