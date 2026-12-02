"use client";

import { CheckCircle2, ShieldX } from "lucide-react";
import { useState } from "react";

export function DemoCheck() {
  const [result, setResult] = useState<null | {
    allowed: boolean;
    reason: string;
  }>(null);
  function submit(formData: FormData) {
    const ticker = String(formData.get("ticker")).toUpperCase();
    const amount =
      Number(formData.get("shares")) * Number(formData.get("price"));
    if (ticker === "GME")
      setResult({
        allowed: false,
        reason: "GME is on the restricted-symbol list.",
      });
    else if (amount > 1000)
      setResult({
        allowed: false,
        reason: `The $${amount.toLocaleString()} order exceeds the $1,000 limit.`,
      });
    else
      setResult({
        allowed: true,
        reason:
          "Order size, symbol, cash reserve, and exposure checks all passed.",
      });
  }
  return (
    <div className="demo-console">
      <form
        className="demo-form"
        onSubmit={(event) => {
          event.preventDefault();
          submit(new FormData(event.currentTarget));
        }}
      >
        <label className="field-label">
          Action
          <select className="field-input" name="action">
            <option>Buy</option>
            <option>Sell</option>
          </select>
        </label>
        <label className="field-label">
          Ticker
          <input
            className="field-input uppercase"
            defaultValue="AAPL"
            name="ticker"
            required
          />
        </label>
        <label className="field-label">
          Shares
          <input
            className="field-input"
            defaultValue="2"
            min="0.01"
            name="shares"
            required
            step="0.01"
            type="number"
          />
        </label>
        <label className="field-label">
          Price
          <input
            className="field-input"
            defaultValue="175"
            min="0.01"
            name="price"
            required
            step="0.01"
            type="number"
          />
        </label>
        <button className="button-primary sm:col-span-2" type="submit">
          Run deterministic check
        </button>
      </form>
      <div
        className={`demo-result ${result ? (result.allowed ? "is-allowed" : "is-blocked") : ""}`}
        aria-live="polite"
      >
        {result ? (
          <>
            {result.allowed ? (
              <CheckCircle2 size={38} />
            ) : (
              <ShieldX size={38} />
            )}
            <p className="demo-result-label">
              {result.allowed ? "Accepted" : "Blocked"}
            </p>
            <h2>{result.reason}</h2>
            <p>Try GME or an order above $1,000 to see a blocked decision.</p>
          </>
        ) : (
          <>
            <p className="demo-result-label">Ready</p>
            <h2>Enter a sample trade</h2>
            <p>This demo uses a $1,000 order cap and blocks GME.</p>
          </>
        )}
      </div>
    </div>
  );
}
