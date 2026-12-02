"use client";

import Link from "next/link";
import { useState } from "react";
import { PagedTable } from "@/components/workspace-controls";

import { positionValueCents, summarizePortfolio } from "@/domain/portfolio";
import type { PortfolioSnapshot } from "@/domain/types";
import { ReviewTradeForm } from "@/components/review-trade-form";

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
  const [view, setView] = useState("holdings");

  return (
    <>
      {partial ? (
        <p className="mb-5 border-l-2 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          SnapTrade could not refresh every value. The last successful snapshot
          is shown and is not presented as current.
        </p>
      ) : null}
      <div
        className="section-switch portfolio-view-switch"
        role="group"
        aria-label="Portfolio workspace"
      >
        <button
          type="button"
          aria-pressed={view === "holdings"}
          onClick={() => setView("holdings")}
        >
          Holdings
        </button>
        <button
          type="button"
          aria-pressed={view === "review"}
          onClick={() => setView("review")}
        >
          Review a trade
        </button>
      </div>
      <div className="dashboard-grid portfolio-dashboard" data-view={view}>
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

          <div className="portfolio-overview mt-4 grid grid-cols-2 gap-3">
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

          <div className="portfolio-allocation mt-4">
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
              </>
            ) : (
              <p className="mt-3 text-sm text-slate-600">
                Allocation is unavailable because one or more required values
                are missing.
              </p>
            )}
          </div>

          <div className="portfolio-positions mt-4">
            <h2 className="section-heading mb-2">Positions</h2>
            <PagedTable
              label="Portfolio positions"
              headings={["Ticker", "Shares", "Price", "Value", "Weight"]}
              rows={snapshot.positions.map((position) => {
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
            />
          </div>
        </section>

        <aside className="portfolio-sidebar space-y-3 lg:col-span-4">
          <section className="boundary-panel boundary-accent portfolio-sidebar-panel review-panel">
            <h2 className="page-heading text-[2rem]">Choose your next move</h2>
            <ReviewTradeForm paused={paused} />
            {paused ? (
              <p className="mt-3 text-sm font-medium text-amber-800">
                Resume the agent from the header before starting a new run.
              </p>
            ) : null}
          </section>

          <section className="boundary-panel boundary-accent portfolio-sidebar-panel">
            <div className="flex items-center justify-between gap-4">
              <h2 className="page-heading text-[2rem]">Decision rules</h2>
              <Link
                className="text-sm font-medium text-emerald-900"
                href="/mandate"
              >
                Review rules →
              </Link>
            </div>
            <p className="mt-3 border-l-2 border-emerald-700 pl-4 text-sm leading-6 text-slate-600">
              Bounds starts with sensible defaults. Adjust position caps, cash
              reserves, order size, excluded tickers, and permitted actions.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
