"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { PageControls } from "@/components/workspace-controls";
import type { MarketResearch } from "@/domain/research";

export function ResearchReport({
  research,
  explanation,
}: {
  research: MarketResearch;
  explanation: string;
}) {
  const [page, setPage] = useState(0);
  const pages = [
    ...research.findings.flatMap((finding) =>
      (
        finding.text.match(/[\s\S]{1,220}(?:\s|$)|\S{1,220}/g) ?? [finding.text]
      ).map((text) => ({ text, source: finding.source })),
    ),
    ...research.missingInfo.map((text) => ({ text, source: null })),
    ...(research.question
      ? (
          research.question.match(/[\s\S]{1,220}(?:\s|$)|\S{1,220}/g) ?? [
            research.question,
          ]
        ).map((text) => ({ text: `Your question: ${text}`, source: null }))
      : []),
    ...(
      explanation.match(/[\s\S]{1,220}(?:\s|$)|\S{1,220}/g) ?? [explanation]
    ).map((text) => ({ text, source: null })),
  ];
  const current = pages[Math.min(page, pages.length - 1)];
  return (
    <div className="research-report">
      <p className="research-meta">
        {research.status === "available"
          ? "Sources retrieved"
          : research.status === "limited"
            ? "Some sources are missing"
            : "Research unavailable"}
        <br />
        {research.sector} · Checked{" "}
        {new Date(research.checkedAt).toLocaleString("en-CA", {
          timeZone: "UTC",
        })}{" "}
        UTC
      </p>
      <p className="paged-text">
        {current?.text ??
          "Research is unavailable. Try again, or enter a trade to check your rules."}
      </p>
      {current?.source ? (
        <a
          className="research-source"
          href={current.source.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {current.source.title}
          <ArrowUpRight aria-hidden="true" size={14} />
        </a>
      ) : null}
      {pages.length > 1 ? (
        <PageControls
          page={page}
          pages={pages.length}
          onChange={setPage}
          label="Research findings"
        />
      ) : null}
    </div>
  );
}
