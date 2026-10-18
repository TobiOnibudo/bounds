import Link from "next/link";

import { positionValueCents, summarizePortfolio } from "@/domain/portfolio";
import type { PortfolioSnapshot } from "@/domain/types";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function formatMoney(cents: number | null): string {
  return cents === null ? "Unavailable" : money.format(cents / 100);
}

function formatAge(isoDate: string): string {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(isoDate).getTime()) / 60_000),
  );
  if (minutes < 1) return "Refreshed just now";
  return `Refreshed ${minutes} min ago`;
}

export function PortfolioView({
  accountName,
  snapshot,
  partial,
  paused,
}: {
  accountName: string;
  snapshot: PortfolioSnapshot;
  partial: boolean;
  paused: boolean;
}) {
  const summary = summarizePortfolio(snapshot);
  const allocations = summary?.allocations ?? [];

  return (
    <>
      {partial ? (
        <p className="mb-5 border-l-2 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          SnapTrade could not refresh every value. The last successful snapshot
          is shown and is not presented as current.
        </p>
      ) : null}
      <div className="dashboard-grid portfolio-dashboard">
        <section className="boundary-panel portfolio-primary lg:col-span-8">
          <div className="portfolio-header flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="data-label">Connected account</p>
              <h1 className="page-heading mt-2">{accountName}</h1>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`text-sm ${partial ? "text-amber-700" : "text-slate-500"}`}
              >
                {partial
                  ? "Refresh unavailable"
                  : formatAge(snapshot.fetchedAt)}
              </span>
              <Link className="button-secondary" href="/portfolio">
                Refresh
              </Link>
            </div>
          </div>

          <div className="portfolio-overview mt-7 grid gap-5 sm:grid-cols-2">
            <div>
              <p className="data-label">Total portfolio value</p>
              <p className="data-value">
                {formatMoney(summary?.totalCents ?? null)}
              </p>
            </div>
            <div className="sm:border-l sm:border-slate-200 sm:pl-8">
              <p className="data-label">Cash</p>
              <p className="data-value">{formatMoney(snapshot.cashCents)}</p>
            </div>
          </div>

          <div className="mt-8">
            <h2 className="section-heading">Allocation snapshot</h2>
            {summary ? (
              <>
                <div
                  aria-label="Portfolio allocation"
                  className="mt-4 flex h-3 overflow-hidden bg-slate-100"
                  role="img"
                >
                  {allocations.map((allocation, index) => (
                    <span
                      className={
                        index % 2 === 0 ? "bg-emerald-800" : "bg-emerald-500"
                      }
                      key={allocation.ticker}
                      style={{ width: `${allocation.weightBps / 100}%` }}
                    />
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
                  {allocations.map((allocation) => (
                    <span key={allocation.ticker}>
                      <b className="font-medium text-slate-950">
                        {allocation.ticker}
                      </b>{" "}
                      {(allocation.weightBps / 100).toFixed(1)}%
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <p className="mt-3 text-sm text-slate-600">
                Allocation is unavailable because one or more required values
                are missing.
              </p>
            )}
          </div>

          <div className="portfolio-positions mt-6 overflow-hidden">
            <table className="data-table">
              <caption className="section-heading mb-3 text-left">
                Positions
              </caption>
              <thead>
                <tr>
                  <th>Ticker</th>
                  <th>Shares</th>
                  <th>Price</th>
                  <th>Value</th>
                  <th>Weight</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.positions.map((position) => {
                  const allocation = allocations.find(
                    (item) => item.ticker === position.ticker,
                  );
                  return (
                    <tr key={position.ticker}>
                      <td className="font-medium text-slate-950">
                        {position.ticker}
                      </td>
                      <td>{position.quantity}</td>
                      <td>{formatMoney(position.priceCents)}</td>
                      <td>{formatMoney(positionValueCents(position))}</td>
                      <td>
                        {allocation
                          ? `${(allocation.weightBps / 100).toFixed(1)}%`
                          : "Unavailable"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="portfolio-sidebar space-y-5 lg:col-span-4">
          <section className="boundary-panel boundary-accent">
            <h2 className="page-heading text-[2rem]">Review a trade</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Turn your portfolio and decision rules into a clear next action.
            </p>
            <form action="/api/agent/run" className="mt-5" method="post">
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="field-label" htmlFor="ticker">
                  Ticker
                  <input
                    className="field-input"
                    id="ticker"
                    maxLength={10}
                    name="ticker"
                    placeholder="AAPL"
                  />
                </label>
                <label className="field-label" htmlFor="quantity">
                  Quantity
                  <input
                    className="field-input"
                    id="quantity"
                    min="0.0001"
                    name="quantity"
                    placeholder="10"
                    step="0.0001"
                    type="number"
                  />
                </label>
                <label className="field-label" htmlFor="targetPrice">
                  Target price
                  <input
                    className="field-input"
                    id="targetPrice"
                    min="0.01"
                    name="targetPrice"
                    placeholder="175.00"
                    step="0.01"
                    type="number"
                  />
                </label>
              </div>
              <button
                className="button-primary mt-4 w-full cursor-pointer disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-300"
                disabled={paused}
                type="submit"
              >
                {paused ? "Reviews paused" : "Review trade"}
              </button>
            </form>
            {paused ? (
              <p className="mt-3 text-sm font-medium text-amber-800">
                Resume the agent from the header before starting a new run.
              </p>
            ) : null}
            <p className="mt-4 text-xs leading-5 text-slate-600">
              Only holdings, weights, cash, and your mandate are sent to
              OpenAI—never tokens, identifiers, or account numbers.
            </p>
          </section>

          <section className="boundary-panel boundary-accent">
            <div className="flex items-center justify-between gap-4">
              <h2 className="page-heading text-[2rem]">Decision rules</h2>
              <Link
                className="text-sm font-medium text-emerald-900"
                href="/mandate"
              >
                Review rules →
              </Link>
            </div>
            <p className="mt-4 border-l-2 border-emerald-700 pl-4 text-sm leading-6 text-slate-600">
              Bounds starts with sensible defaults. Adjust position caps, cash
              reserves, order size, excluded tickers, and permitted actions.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
