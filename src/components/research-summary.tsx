"use client";

import type { MarketResearch } from "@/domain/research";
import { DetailDialog } from "@/components/detail-dialog";
import { ResearchReport } from "@/components/research-report";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

export function ResearchSummary({
  research,
  explanation,
  checkText,
  impactText,
  tradeDescription,
}: {
  research: MarketResearch;
  explanation: string;
  checkText: string;
  impactText: string;
  tradeDescription?: string;
}) {
  return (
    <section
      className="research-workspace"
      aria-labelledby="research-result-title"
    >
      <header className="research-panel-header">
        <div>
          <h1 id="research-result-title">Research report</h1>
          <p>{research.sector}</p>
        </div>
        <span className="research-panel-status">
          {research.status === "available"
            ? "Sources retrieved"
            : research.status === "limited"
              ? "Some sources missing"
              : "Sources unavailable"}
        </span>
      </header>
      <div
        className="research-panel-body"
        role="region"
        aria-label="Full research report"
        tabIndex={0}
      >
        <ResearchReport research={research} explanation="" />
      </div>
      <footer className="research-panel-footer">
        <DetailDialog
          title={
            research.portfolioRanking
              ? "How your ideas are ranked"
              : "Portfolio fit and saved assessment"
          }
          label={
            research.portfolioRanking
              ? "How ranking and trade checks work"
              : "View portfolio fit separately"
          }
          scrollable
        >
          <div className="research-report">
            <section>
              {research.portfolioRanking ? (
                <>
                  <h3>What affects your ranking</h3>
                  <p>{research.portfolioRanking.method}</p>
                  <ul>
                    {research.portfolioRanking.notes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                  <p className="research-meta">
                    Based on your connected portfolio from{" "}
                    {new Date(
                      research.portfolioRanking.snapshotAt,
                    ).toLocaleString("en-CA", { timeZone: "UTC" })}{" "}
                    UTC.
                  </p>
                </>
              ) : (
                <>
                  <h3>Portfolio fit</h3>
                  <p>
                    Research identifies companies to investigate. These
                    portfolio checks do not approve an investment or place a
                    trade.
                  </p>
                  {research.portfolioFit?.length ? (
                    research.portfolioFit.map((fit) => (
                      <section key={fit.ticker}>
                        <h4>{fit.ticker}</h4>
                        <p>
                          {fit.maxTradeValueUsd === null
                            ? "A trade value could not be estimated."
                            : `Estimated trade value limit: ${money.format(fit.maxTradeValueUsd)}.`}
                        </p>
                        <ul>
                          {fit.reasons.map((reason, index) => (
                            <li key={index}>{reason}</li>
                          ))}
                        </ul>
                        {fit.priceNotice ? <p>{fit.priceNotice}</p> : null}
                      </section>
                    ))
                  ) : (
                    <p>No company-specific portfolio fit was recorded.</p>
                  )}
                </>
              )}
            </section>
            {research.kind !== "stock_discovery" ? (
              <>
                <details>
                  <summary>Saved portfolio assessment</summary>
                  <p>
                    This saved assessment concerns your account and is separate
                    from the company research.
                  </p>
                  <p className="research-preserve-paragraphs">{explanation}</p>
                  {tradeDescription ? <p>{tradeDescription}</p> : null}
                </details>
                <details>
                  <summary>Saved trade rule checks</summary>
                  <p>{checkText}</p>
                </details>
                <details>
                  <summary>Saved portfolio impact</summary>
                  <p>{impactText}</p>
                </details>
              </>
            ) : null}
          </div>
        </DetailDialog>
      </footer>
    </section>
  );
}
