"use client";

import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";

export function PauseControl() {
  const [paused, setPaused] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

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
    setError(false);
    const next = !paused;
    try {
      const response = await fetch("/api/agent/pause", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paused: next }),
      });
      if (response.ok) {
        setPaused(next);
        window.location.reload();
      } else {
        setError(true);
      }
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <button
      aria-pressed={paused ?? false}
      aria-label={paused ? "Resume reviews" : "Pause reviews"}
      title={error ? "Update failed. Try again." : undefined}
      className={`button-secondary pause-control gap-2 ${
        paused ? "border-amber-400 bg-amber-50 text-amber-950" : ""
      }`}
      disabled={saving || paused === null}
      onClick={toggle}
      type="button"
    >
      {paused ? (
        <Play aria-hidden="true" size={15} />
      ) : (
        <Pause aria-hidden="true" size={15} />
      )}
      <span className="pause-label">
        {paused === null
          ? "Review status"
          : paused
            ? "Resume reviews"
            : "Pause reviews"}
      </span>
      <span className="pause-mobile-label">
        {paused === null ? "Reviews" : paused ? "Resume" : "Pause"}
      </span>
    </button>
  );
}
