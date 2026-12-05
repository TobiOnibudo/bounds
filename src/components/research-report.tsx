"use client";

import { ArrowUpRight } from "lucide-react";
import type { MarketResearch, ResearchSource } from "@/domain/research";

function uniqueSources(sources: ResearchSource[]) {
  return [...new Map(sources.map((source) => [source.url, source])).values()];
}

function mergeAdjacentFindings(findings: MarketResearch["findings"]) {
  return findings.reduce<MarketResearch["findings"]>((merged, finding) => {
    const previous = merged.at(-1);
    if (previous?.source.url === finding.source.url) {
      previous.text = `${previous.text.trim()} ${finding.text.trim()}`;
    } else {
      merged.push({ ...finding });
    }
    return merged;
  }, []);
}

function SourceLinks({ sources }: { sources: ResearchSource[] }) {
  return sources.length ? (
    <div className="research-inline-sources" aria-label="Supporting sources">
      {uniqueSources(sources).map((source) => (
        <a
          key={source.url}
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {source.title}
          <ArrowUpRight aria-hidden="true" size={14} />
        </a>
      ))}
    </div>
  ) : null;
}

export function ResearchReport({
  research,
  explanation,
}: {
  research: MarketResearch;
  explanation: string;
}) {
  const findings = mergeAdjacentFindings(research.findings);
  const portfolioFits = new Map(
    research.portfolioFit?.map((fit) => [fit.ticker, fit]) ?? [],
  );
  const sources = uniqueSources([
    ...(research.answer?.sources ?? []),
    ...(research.answer?.companies.flatMap((company) => company.sources) ?? []),
    ...research.findings.map((finding) => finding.source),
    ...(research.candidates?.map((candidate) => candidate.source) ?? []),
  ]);
  const limitations = [
    ...new Set([
      ...(research.answer?.limitations ?? []),
      ...research.missingInfo,
    ]),
  ];
  return (
    <article className="research-report">
      {research.question.trim() ? (
        <section className="research-question">
          <h2>Your question</h2>
          <p>{research.question}</p>
        </section>
      ) : null}
      <p className="research-meta">
        {research.sector} - Checked{" "}
        {new Date(research.checkedAt).toLocaleString("en-CA", {
          timeZone: "UTC",
        })}{" "}
        UTC
      </p>
      {research.portfolioRanking ? (
        <section className="research-portfolio-intro">
          <h2>Suggestions for your portfolio</h2>
          <p>{research.portfolioRanking.summary}</p>
          <p>
            These ideas consider what you already own. Cash and trade-size
            limits do not block suggestions; those checks happen when you choose
            a trade and amount.
          </p>
        </section>
      ) : null}
      {research.answer ? (
        <>
          <section>
            <h2>
              {research.portfolioRanking
                ? "Business research summary"
                : "Research answer"}
            </h2>
            <p className="research-preserve-paragraphs">
              {research.answer.summary}
            </p>
            <SourceLinks sources={research.answer.sources} />
          </section>
          {research.answer.companies.length ? (
            <section>
              <h2>
                {research.portfolioRanking
                  ? "Your ranked ideas"
                  : "Companies to investigate"}
              </h2>
              <div className="research-company-list">
                {research.answer.companies.map((company) => {
                  const fit = portfolioFits.get(company.ticker);
                  return (
                    <section className="research-company" key={company.ticker}>
                      <h3>
                        {fit?.rank ? `${fit.rank}. ` : ""}
                        {company.name} <span>{company.ticker}</span>
                      </h3>
                      <h4>Why investigate</h4>
                      <p>{company.reason}</p>
                      {research.portfolioRanking && fit?.notes?.length ? (
                        <div className="research-portfolio-points">
                          <h4>Fit with what you own</h4>
                          <ul>
                            {fit.notes.map((note) => (
                              <li key={note}>{note}</li>
                            ))}
                          </ul>
                          {fit.sectorSource ? (
                            <SourceLinks sources={[fit.sectorSource]} />
                          ) : null}
                        </div>
                      ) : null}
                      <h4>Risks to consider</h4>
                      <p>{company.risk}</p>
                      <SourceLinks sources={company.sources} />
                    </section>
                  );
                })}
              </div>
            </section>
          ) : null}
        </>
      ) : null}
      {!research.answer && research.candidates?.length ? (
        <section>
          <h2>Companies identified in the research</h2>
          {research.candidates.map((candidate) => (
            <div className="research-finding" key={candidate.ticker}>
              <h3>
                {candidate.name} <span>{candidate.ticker}</span>
              </h3>
              <SourceLinks sources={[candidate.source]} />
            </div>
          ))}
        </section>
      ) : null}
      {findings.length ? (
        <section>
          <h2>
            {research.answer ? "Research findings" : "Public research findings"}
          </h2>
          {findings.map((finding, index) => (
            <div className="research-finding" key={index}>
              <p>{finding.text}</p>
              <SourceLinks sources={[finding.source]} />
            </div>
          ))}
        </section>
      ) : !research.answer ? (
        <section>
          <h2>Research unavailable</h2>
          <p>No public research findings were saved for this request.</p>
        </section>
      ) : null}
      {limitations.length ? (
        <section>
          <h2>Limitations and missing information</h2>
          <ul>
            {limitations.map((limitation, index) => (
              <li key={index}>{limitation}</li>
            ))}
          </ul>
        </section>
      ) : null}
      {sources.length ? (
        <section>
          <h2>Sources</h2>
          <ol className="research-source-list">
            {sources.map((source) => (
              <li key={source.url}>
                <a href={source.url} target="_blank" rel="noopener noreferrer">
                  {source.title}
                  <ArrowUpRight aria-hidden="true" size={14} />
                </a>
                <span>{new URL(source.url).hostname}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
      {explanation.trim() ? (
        <details>
          <summary>Saved portfolio assessment</summary>
          <p>
            This account assessment is separate from the public company
            research.
          </p>
          <p className="research-preserve-paragraphs">{explanation}</p>
        </details>
      ) : null}
    </article>
  );
}
