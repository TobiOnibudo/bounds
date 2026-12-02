"use client";

import { CheckCircle2, LoaderCircle, ShieldX, X } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { useState } from "react";
import { TradeActionSelect } from "@/components/trade-action-select";

type ReviewResult = {
  decisionId: string;
  outcome: "allowed" | "blocked";
  proposal: { action: string; ticker: string | null };
  checks: Array<{ id: string; passed: boolean; detail: string }>;
};

function AnalysisLinkContent() {
  const { pending } = useLinkStatus();
  return (
    <span className="inline-flex items-center gap-2" aria-live="polite">
      {pending ? (
        <LoaderCircle
          aria-hidden="true"
          className="size-4 animate-spin motion-reduce:animate-none"
        />
      ) : null}
      {pending ? "Opening analysis…" : "View full analysis"}
    </span>
  );
}

export function ReviewTradeForm({ paused }: { paused: boolean }) {
  const [submitting, setSubmitting] = useState(false);
  const [reviewType, setReviewType] = useState<"portfolio" | "trade">(
    "portfolio",
  );
  const [result, setResult] = useState<ReviewResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isTradeReview = reviewType === "trade";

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
            <span>Portfolio review</span>
            <small>Let AI suggest the most relevant next action</small>
          </label>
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
            <span>Specific trade</span>
            <small>Run your exact trade through deterministic guardrails</small>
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
        ) : null}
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
              className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
            />
            {isTradeReview ? "Checking tradeâ€¦" : "Reviewing portfolioâ€¦"}
          </>
        ) : paused ? (
          "Reviews paused"
        ) : isTradeReview ? (
          "Check trade"
        ) : (
          "Find the next action"
        )}
      </button>
      {!isTradeReview ? (
        <p aria-live="polite" className="mt-3 text-sm leading-5 text-slate-500">
          Uses your holdings, cash, and active guardrails to suggest one action.
        </p>
      ) : null}
      {error ? (
        <p className="review-error" role="alert">
          {error}
        </p>
      ) : null}
      {result ? (
        <div className={`instant-result is-${result.outcome}`} role="status">
          <button
            aria-label="Close result"
            className="instant-result-close"
            onClick={() => setResult(null)}
            type="button"
          >
            <X size={18} />
          </button>
          {result.outcome === "allowed" ? (
            <CheckCircle2 aria-hidden="true" size={34} />
          ) : (
            <ShieldX aria-hidden="true" size={34} />
          )}
          <p className="instant-result-label">
            {result.outcome === "allowed" ? "Accepted" : "Blocked"}
          </p>
          <h3 className="capitalize">
            {result.proposal.action} {result.proposal.ticker}
          </h3>
          <p>
            {result.outcome === "allowed"
              ? "Every active guardrail passed."
              : (result.checks.find((check) => !check.passed)?.detail ??
                "A guardrail blocked this trade.")}
          </p>
          <Link
            className="button-secondary mt-5"
            href={`/decisions/${result.decisionId}`}
          >
            <AnalysisLinkContent />
          </Link>
        </div>
      ) : null}
    </form>
  );
}
