import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppHeader } from "@/components/app-header";
import { PortfolioView } from "@/components/portfolio-view";
import { pageTitle } from "@/lib/config";
import { fetchPortfolio } from "@/server/snaptrade/portfolio-service";
import { getSession } from "@/server/session";
import { isAgentPaused } from "@/server/db/agent-state";

export const metadata: Metadata = { title: pageTitle("Portfolio") };
export const dynamic = "force-dynamic";

export default async function PortfolioPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!session.auth) redirect("/?auth_error=sign_in_required");
  const query = await searchParams;
  const agentError =
    typeof query.agent_error === "string" ? query.agent_error : null;
  const agentMessages: Record<string, string> = {
    agent_paused: "The agent is paused. Resume it before running a new review.",
    portfolio_unavailable:
      "Bounds could not refresh your connected portfolio. Check the SnapTrade connection and try again.",
    portfolio_incomplete:
      "Your portfolio is missing cash or pricing data needed for a safe review.",
    persistence_failed:
      "The review could not be saved. Check the local database and try again.",
  };

  const [portfolio, paused] = await Promise.all([
    fetchPortfolio(session.auth.userId),
    isAgentPaused(session.auth.userId),
  ]);

  return (
    <div className="app-shell">
      <AppHeader active="Portfolio" />
      <main className="workspace-page portfolio-workspace">
        <div className="portfolio-content">
          {agentError && agentMessages[agentError] ? (
            <p className="mb-5 border-l-2 border-rose-600 bg-rose-50 px-4 py-3 text-sm text-rose-900">
              {agentMessages[agentError]}
            </p>
          ) : null}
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
    </div>
  );
}
