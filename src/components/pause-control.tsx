"use client";

import { useEffect, useState } from "react";

export function PauseControl() {
  const [paused, setPaused] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/agent/pause")
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { paused?: boolean } | null) => {
        if (active && typeof body?.paused === "boolean") setPaused(body.paused);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  async function toggle() {
    if (paused === null) return;
    setSaving(true);
    const next = !paused;
    const response = await fetch("/api/agent/pause", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paused: next }),
    });
    if (response.ok) {
      setPaused(next);
      window.location.reload();
    } else {
      setSaving(false);
    }
  }

  return (
    <button
      aria-pressed={paused ?? false}
      className={`button-secondary hidden gap-2 sm:inline-flex ${
        paused ? "border-amber-400 bg-amber-50 text-amber-950" : ""
      }`}
      disabled={saving || paused === null}
      onClick={toggle}
      type="button"
    >
      <span aria-hidden="true">{paused ? "▶" : "Ⅱ"}</span>
      {paused === null
        ? "Agent status"
        : paused
          ? "Resume agent"
          : "Pause agent"}
    </button>
  );
}
