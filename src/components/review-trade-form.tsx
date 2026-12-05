"use client";

import {
  BookOpen,
  CheckCircle2,
  LoaderCircle,
  ShieldX,
  TriangleAlert,
  X,
} from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { useState } from "react";
import { TradeActionSelect } from "@/components/trade-action-select";
import type { Proposal } from "@/domain/decision";
import { decisionPresentation } from "@/domain/decision-presentation";
import { PagedText } from "@/components/workspace-controls";
import { FieldSelect } from "@/components/field-select";
import { STOCK_RESEARCH_SECTORS } from "@/lib/research-sectors";

type ReviewResult = {
  decisionId: string;
  outcome: "allowed" | "blocked";
  proposal: Proposal;
  checks: Array<{ id: string; passed: boolean; detail: string }>;
};

function AnalysisLinkContent({ discovery }: { discovery: boolean }) {
  const { pending } = useLinkStatus();
  return (
    <span className="inline-flex items-center gap-2" aria-live="polite">
      {pending ? (
        <LoaderCircle
          aria-hidden="true"
          className="size-4 animate-spin motion-reduce:animate-none"
        />
      ) : null}
      {pending
        ? discovery
          ? "Opening research..."
          : "Opening analysis..."
        : discovery
          ? "Read research"
          : "View full analysis"}
    </span>
  );
}

export function ReviewTradeForm({ paused }: { paused: boolean }) {
  const [submitting, setSubmitting] = useState(false);
  const [reviewType, setReviewType] = useState<"portfolio" | "trade">("trade");
  const [result, setResult] = useState<ReviewResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isTradeReview = reviewType === "trade";
  const isDiscovery = result?.proposal.research?.kind === "stock_discovery";
  const researchQuestion = isDiscovery
    ? result?.proposal.research?.question.trim()
    : undefined;
  const presentation = result
    ? decisionPresentation(result.proposal, result.outcome)
    : null;

  async function submit(formData: FormData) {
    setSubmitting(true);
    setResult(null);
    setError(null);
    try {
      const response = await fetch("/api/agent/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(formData)),
      });
      const body = (await response.json()) as ReviewResult & {
        message?: string;
      };
      if (!response.ok) {
        setError(
          body.message ?? "The review could not be completed. Try again.",
        );
        return;
      }
      setResult(body);
    } catch {
      setError("The review could not be completed. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!submitting) void submit(new FormData(event.currentTarget));
      }}
      aria-busy={submitting}
      className="review-form mt-4"
    >
      <fieldset disabled={submitting}>
        <legend className="sr-only">Review type</legend>
        <div className="review-type-switch" role="radiogroup">
          <label
            className={
              isTradeReview ? "review-type is-selected" : "review-type"
            }
          >
            <input
              checked={isTradeReview}
              name="reviewType"
              onChange={() => setReviewType("trade")}
              type="radio"
              value="trade"
            />
            <span>Your trade</span>
            <small>Check the trade you have in mind</small>
          </label>
          <label
            className={
              isTradeReview ? "review-type" : "review-type is-selected"
            }
          >
            <input
              checked={!isTradeReview}
              name="reviewType"
              onChange={() => setReviewType("portfolio")}
              type="radio"
              value="portfolio"
            />
            <span>Research & ideas</span>
            <small>Explore a sector with current sources</small>
          </label>
        </div>
        {isTradeReview ? (
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            <TradeActionSelect disabled={submitting} />
            <label className="field-label">
              Ticker
              <input
                autoCapitalize="characters"
                className="field-input uppercase"
                maxLength={10}
                name="ticker"
                placeholder="AAPL"
                required
              />
            </label>
            <label className="field-label">
              Shares
              <input
                className="field-input"
                min="0.0001"
                name="quantity"
                placeholder="10"
                required
                step="0.0001"
                type="number"
              />
            </label>
            <label className="field-label">
              Price per share (USD)
              <input
                className="field-input"
                min="0.01"
                name="targetPrice"
                placeholder="175.00"
                required
                step="0.01"
                type="number"
              />
            </label>
          </div>
        ) : (
          <div className="research-inputs mt-4 grid gap-3">
            <input name="researchGoal" type="hidden" value="discover" />
            <FieldSelect
              label="Sector to explore"
              name="researchSector"
              defaultValue="market"
              options={STOCK_RESEARCH_SECTORS}
              disabled={submitting}
            />
            <label className="field-label">
              Your stock research question (optional)
              <textarea
                className="field-input"
                name="researchQuestion"
                rows={2}
                maxLength={400}
                placeholder="Which technology stocks are worth investigating, and why?"
              />
            </label>
          </div>
        )}
      </fieldset>
      <button
        className="button-primary mt-4 w-full cursor-pointer gap-2 disabled:cursor-wait disabled:opacity-75"
        disabled={paused || submitting}
        type="submit"
      >
        {submitting ? (
          <>
            <span
              aria-hidden="true"
              className="size-4 shrink-0 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none"
            />
            {isTradeReview ? "Checking trade..." : "Researching your idea..."}
          </>
        ) : paused ? (
          "Reviews paused"
        ) : isTradeReview ? (
          "Check trade"
        ) : (
          "Research stocks"
        )}
      </button>
      {!isTradeReview ? (
        <p
          aria-live="polite"
          className="research-hint mt-3 text-sm leading-5 text-slate-500"
        >
          Company comparisons and sources, with portfolio fit checked
          separately.
        </p>
      ) : null}
      {error ? (
        <p className="review-error" role="alert">
          {error}
        </p>
      ) : null}
      {result && presentation ? (
        <div className={`instant-result is-${presentation.tone}`} role="status">
          <button
            aria-label="Close result"
            className="instant-result-close"
            onClick={() => setResult(null)}
            type="button"
          >
            <X size={18} />
          </button>
          {presentation.tone === "allowed" ? (
            <CheckCircle2 aria-hidden="true" size={34} />
          ) : presentation.tone === "blocked" ? (
            <ShieldX aria-hidden="true" size={34} />
          ) : presentation.tone === "research" ? (
            <BookOpen aria-hidden="true" size={34} />
          ) : (
            <TriangleAlert aria-hidden="true" size={34} />
          )}
          <p className="instant-result-label">{presentation.label}</p>
          <h3
            className={isDiscovery ? undefined : "capitalize"}
            title={researchQuestion}
          >
            {isDiscovery
              ? researchQuestion
                ? researchQuestion.length > 100
                  ? `${researchQuestion.slice(0, 100).trimEnd()}…`
                  : researchQuestion
                : "Stock research"
              : result.proposal.action === "buy" ||
                  result.proposal.action === "sell"
                ? `${result.proposal.action} ${result.proposal.ticker}`
                : "Review the reasons before deciding"}
          </h3>
          <PagedText
            pageSize={140}
            text={
              presentation.tone === "blocked"
                ? (result.checks.find((check) => !check.passed)?.detail ??
                  presentation.detail)
                : presentation.detail
            }
          />
          {result.proposal.research?.status !== undefined &&
          result.proposal.research.status !== "available" ? (
            <p className="research-availability">
              {result.proposal.research.status === "unavailable"
                ? "Market research could not load. See the analysis for what is missing."
                : "Some research data is missing. See the analysis for details."}
            </p>
          ) : null}
          <Link
            className="button-secondary mt-5"
            href={`/decisions/${result.decisionId}`}
          >
            <AnalysisLinkContent discovery={isDiscovery} />
          </Link>
        </div>
      ) : null}
    </form>
  );
}
