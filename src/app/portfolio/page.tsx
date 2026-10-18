import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppHeader } from "@/components/app-header";
import { PortfolioView } from "@/components/portfolio-view";
import { SimulationNotice } from "@/components/simulation-notice";
import { pageTitle } from "@/lib/config";
import { fetchPortfolio } from "@/server/snaptrade/portfolio-service";
import { getSession } from "@/server/session";
import { isAgentPaused } from "@/server/db/agent-state";

export const metadata: Metadata = { title: pageTitle("Portfolio") };
export const dynamic = "force-dynamic";

export default async function PortfolioPage() {
  const session = await getSession();
  if (!session.auth) redirect("/?auth_error=sign_in_required");

  const [portfolio, paused] = await Promise.all([
    fetchPortfolio(session.auth.userId),
    isAgentPaused(session.auth.userId),
  ]);

  return (
    <>
      <AppHeader active="Portfolio" />
      <main className="mx-auto max-w-[1440px] px-5 py-5 sm:px-8">
        <SimulationNotice />
        <div className="mt-5">
          {portfolio.ok ? (
            <PortfolioView
              accountName={portfolio.value.accountName}
              partial={portfolio.value.unavailableAccounts.length > 0}
              paused={paused}
              snapshot={portfolio.value.snapshot}
            />
          ) : (
            <section className="boundary-panel mx-auto mt-12 max-w-2xl text-center">
              <h1 className="page-heading">Portfolio unavailable</h1>
              <p className="mt-3 leading-7 text-slate-600">
                Bounds could not load a complete portfolio snapshot. Missing
                data is never shown as zero. Check the connection in SnapTrade,
                then try again.
              </p>
              <a className="button-primary mt-6 inline-flex" href="/portfolio">
                Try again
              </a>
            </section>
          )}
        </div>
      </main>
    </>
  );
}
