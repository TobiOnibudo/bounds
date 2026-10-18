"use client";

import { useState } from "react";

export function ReviewTradeForm({ paused }: { paused: boolean }) {
  const [submitting, setSubmitting] = useState(false);

  return (
    <form
      action="/api/agent/run"
      aria-busy={submitting}
      className="mt-5"
      method="post"
      onSubmit={() => setSubmitting(true)}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="field-label" htmlFor="ticker">
          Ticker
          <input
            className="field-input"
            disabled={submitting}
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
            disabled={submitting}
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
            disabled={submitting}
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
        className="button-primary mt-4 w-full cursor-pointer gap-2 disabled:cursor-wait disabled:border-slate-300 disabled:bg-slate-300"
        disabled={paused || submitting}
        type="submit"
      >
        {submitting ? (
          <>
            <span
              aria-hidden="true"
              className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
            />
            Reviewing portfolio…
          </>
        ) : paused ? (
          "Reviews paused"
        ) : (
          "Review trade"
        )}
      </button>
      <p aria-live="polite" className="mt-3 text-center text-xs text-slate-500">
        {submitting
          ? "Checking your portfolio and decision rules. This can take a few seconds."
          : "Leave the fields blank for a portfolio-wide review."}
      </p>
    </form>
  );
}
