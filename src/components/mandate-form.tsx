"use client";

import { useState } from "react";

import type { Mandate } from "@/domain/types";

interface MandateFormProps {
  initial: Mandate | null;
  version: number | null;
}

export function MandateForm({ initial, version }: MandateFormProps) {
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const [savedVersion, setSavedVersion] = useState(version);

  async function submit(formData: FormData) {
    setStatus("saving");
    const response = await fetch("/api/mandate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        maxPositionPct: Number(formData.get("maxPositionPct")),
        minCashReservePct: Number(formData.get("minCashReservePct")),
        maxOrderNotional: Number(formData.get("maxOrderNotional")),
        excludedTickers: String(formData.get("excludedTickers") ?? "")
          .split(",")
          .map((ticker) => ticker.trim())
          .filter(Boolean),
        allowedActions: formData.getAll("allowedActions"),
      }),
    });
    if (!response.ok) {
      setStatus("error");
      return;
    }
    const body = (await response.json()) as { version: number };
    setSavedVersion(body.version);
    setStatus("saved");
  }

  return (
    <form action={submit} className="mt-8 space-y-7">
      <div className="grid gap-6 sm:grid-cols-2">
        <label className="field-label">
          Maximum position (%)
          <input
            className="field-input"
            defaultValue={initial?.maxPositionPct ?? 10}
            max={100}
            min={1}
            name="maxPositionPct"
            required
            step="0.01"
            type="number"
          />
        </label>
        <label className="field-label">
          Minimum cash reserve (%)
          <input
            className="field-input"
            defaultValue={initial?.minCashReservePct ?? 5}
            max={100}
            min={0}
            name="minCashReservePct"
            required
            step="0.01"
            type="number"
          />
        </label>
        <label className="field-label">
          Maximum order notional (USD)
          <input
            className="field-input"
            defaultValue={
              initial ? (initial.maxOrderNotionalCents / 100).toFixed(2) : ""
            }
            min={0.01}
            name="maxOrderNotional"
            placeholder="1000.00"
            required
            step="0.01"
            type="number"
          />
        </label>
        <label className="field-label">
          Excluded tickers
          <input
            className="field-input uppercase"
            defaultValue={initial?.excludedTickers.join(", ") ?? ""}
            name="excludedTickers"
            placeholder="GME, TSLA"
          />
          <span className="mt-2 block text-xs font-normal text-slate-500">
            Separate tickers with commas.
          </span>
        </label>
      </div>

      <fieldset>
        <legend className="field-label">Allowed actions</legend>
        <div className="mt-3 flex gap-6">
          {(["buy", "sell"] as const).map((action) => (
            <label className="flex items-center gap-2 text-sm" key={action}>
              <input
                defaultChecked={
                  initial?.allowedActions.includes(action) ?? true
                }
                name="allowedActions"
                type="checkbox"
                value={action}
              />
              <span className="capitalize">{action}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-4 border-t border-slate-200 pt-6">
        <button
          className="button-primary"
          disabled={status === "saving"}
          type="submit"
        >
          {status === "saving" ? "Saving…" : "Save new version"}
        </button>
        <p aria-live="polite" className="text-sm text-slate-600">
          {status === "saved"
            ? `Version ${savedVersion} saved. Earlier decisions keep their original version.`
            : status === "error"
              ? "The mandate could not be saved. Check every field and try again."
              : savedVersion
                ? `Current version ${savedVersion}`
                : "No mandate saved yet."}
        </p>
      </div>
    </form>
  );
}
