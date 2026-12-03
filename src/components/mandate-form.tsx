"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import {
  Ban,
  Landmark,
  Plus,
  ShieldCheck,
  Trash2,
  WalletCards,
} from "lucide-react";

import type { Mandate } from "@/domain/types";
import { DetailDialog } from "@/components/detail-dialog";

interface MandateFormProps {
  initial: Mandate | null;
  version: number | null;
}

const defaultEnabledRules = {
  exposure: true,
  cash: true,
  order: true,
  restricted: true,
};

export function MandateForm({ initial, version }: MandateFormProps) {
  const fallback: Mandate = initial ?? {
    maxPositionPct: 10,
    minCashReservePct: 5,
    maxOrderNotionalCents: 100000,
    excludedTickers: [],
    allowedActions: ["buy", "sell"],
  };
  const [profiles, setProfiles] = useState<
    Array<{ id: string; name: string; config: Mandate }>
  >([{ id: "default", name: "Core safety", config: fallback }]);
  const [activeProfileId, setActiveProfileId] = useState("default");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const [savedVersion, setSavedVersion] = useState(version);
  const [confirmingDeletion, setConfirmingDeletion] = useState(false);
  const [confirmationContainer, setConfirmationContainer] = useState<
    HTMLElement | undefined
  >(undefined);
  const deleteProfileButton = useRef<HTMLButtonElement>(null);
  const [ruleView, setRuleView] = useState(0);
  const activeProfile =
    profiles.find((profile) => profile.id === activeProfileId) ?? profiles[0]!;
  const enabledRules = activeProfile.config.enabledRules ?? defaultEnabledRules;

  useEffect(() => {
    const stored = window.localStorage.getItem("bounds-policy-profiles");
    if (!stored) return undefined;
    try {
      const parsed = JSON.parse(stored) as typeof profiles;
      if (parsed.length) {
        const frame = window.requestAnimationFrame(() => {
          setProfiles(parsed);
          setActiveProfileId(parsed[0]!.id);
        });
        return () => window.cancelAnimationFrame(frame);
      }
    } catch {
      /* Ignore malformed local demo state. */
    }
    return undefined;
  }, []);

  function addProfile() {
    const id = crypto.randomUUID();
    setProfiles((current) => [
      ...current,
      {
        id,
        name: `Rules ${current.length + 1}`,
        config: activeProfile.config,
      },
    ]);
    setActiveProfileId(id);
    setStatus("idle");
  }

  function deleteActiveProfile() {
    if (profiles.length === 1) return;

    const activeIndex = profiles.findIndex(
      (profile) => profile.id === activeProfileId,
    );
    const updatedProfiles = profiles.filter(
      (profile) => profile.id !== activeProfileId,
    );
    const nextProfile =
      updatedProfiles[Math.max(0, activeIndex - 1)] ?? updatedProfiles[0]!;

    setProfiles(updatedProfiles);
    setActiveProfileId(nextProfile.id);
    window.localStorage.setItem(
      "bounds-policy-profiles",
      JSON.stringify(updatedProfiles),
    );
    setConfirmingDeletion(false);
    setStatus("idle");
  }

  async function submit(formData: FormData) {
    setStatus("saving");
    try {
      const config: Mandate = {
        maxPositionPct: Number(formData.get("maxPositionPct")),
        minCashReservePct: Number(formData.get("minCashReservePct")),
        maxOrderNotionalCents: Math.round(
          Number(formData.get("maxOrderNotional")) * 100,
        ),
        excludedTickers: String(formData.get("excludedTickers") ?? "")
          .split(",")
          .map((ticker) => ticker.trim().toUpperCase())
          .filter(Boolean),
        allowedActions: formData.getAll(
          "allowedActions",
        ) as Mandate["allowedActions"],
        enabledRules: {
          exposure: formData.get("enabledExposure") === "on",
          cash: formData.get("enabledCash") === "on",
          order: formData.get("enabledOrder") === "on",
          restricted: formData.get("enabledRestricted") === "on",
        },
      };
      const updatedProfiles = profiles.map((profile) =>
        profile.id === activeProfileId
          ? { ...profile, name: String(formData.get("profileName")), config }
          : profile,
      );
      setProfiles(updatedProfiles);
      window.localStorage.setItem(
        "bounds-policy-profiles",
        JSON.stringify(updatedProfiles),
      );
      const response = await fetch("/api/mandate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...config,
          maxOrderNotional: config.maxOrderNotionalCents / 100,
        }),
      });
      if (!response.ok) {
        setStatus("error");
        return;
      }
      const body = (await response.json()) as { version: number };
      setSavedVersion(body.version);
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }

  return (
    <form
      action={submit}
      className="mandate-form mt-3 space-y-2"
      noValidate
      onSubmitCapture={(event) => {
        const firstInvalid =
          event.currentTarget.querySelector<HTMLInputElement>(
            "input:invalid, select:invalid, textarea:invalid",
          );
        if (!firstInvalid) return;
        event.preventDefault();
        const card = firstInvalid.closest(".policy-card");
        if (card?.parentElement) {
          const index = Array.from(card.parentElement.children).indexOf(card);
          flushSync(() => setRuleView(index));
        }
        const dialog = firstInvalid.closest("dialog");
        if (dialog && !dialog.open) dialog.showModal();
        firstInvalid.focus();
        firstInvalid.reportValidity();
      }}
    >
      <DetailDialog
        title="Manage rule profiles"
        label={`Profile: ${activeProfile.name}`}
        className="profile-manager-trigger"
      >
        <div className="profile-bar">
          <select
            className="field-input profile-select"
            aria-label="Rule profiles"
            value={activeProfileId}
            onChange={(event) => {
              setActiveProfileId(event.target.value);
              setStatus("idle");
            }}
          >
            {profiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.name}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap gap-3">
            <button
              aria-label="New profile"
              className="button-secondary gap-2"
              onClick={addProfile}
              type="button"
            >
              <Plus size={16} />
              New profile
            </button>
            <button
              aria-label={`Delete ${activeProfile.name} rule profile`}
              className="button-secondary gap-2 border-rose-200 text-rose-700 hover:border-rose-300 hover:bg-rose-50"
              disabled={profiles.length === 1}
              ref={deleteProfileButton}
              onClick={(event) => {
                setConfirmationContainer(
                  event.currentTarget.closest("dialog") ?? undefined,
                );
                setConfirmingDeletion(true);
              }}
              type="button"
            >
              <Trash2 aria-hidden="true" size={16} />
              Delete profile
            </button>
          </div>
        </div>
        <label className="field-label max-w-sm">
          Profile name
          <input
            className="field-input"
            defaultValue={activeProfile.name}
            id="policy-profile-name"
            key={`name-${activeProfile.id}`}
            name="profileName"
            required
          />
        </label>
      </DetailDialog>
      <div
        className="section-switch rule-view-switch"
        role="group"
        aria-label="Rule category"
      >
        {["Exposure", "Cash", "Orders", "Symbols"].map((label, index) => (
          <button
            type="button"
            key={label}
            aria-pressed={ruleView === index}
            onClick={() => setRuleView(index)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="policy-grid" key={activeProfile.id} data-view={ruleView}>
        <section className="policy-card">
          <div className="policy-card-title">
            <Landmark aria-hidden="true" className="policy-icon" size={20} />
            <div>
              <h2>Exposure limits</h2>
              <p>Keep any one holding in proportion.</p>
            </div>
          </div>
          <label className="policy-toggle">
            <input
              defaultChecked={enabledRules.exposure}
              name="enabledExposure"
              type="checkbox"
            />
            Enable exposure limit
          </label>
          <label className="field-label">
            Maximum position (%)
            <input
              className="field-input"
              defaultValue={activeProfile.config.maxPositionPct}
              max={100}
              min={1}
              name="maxPositionPct"
              required
              step="0.01"
              type="number"
            />
          </label>
        </section>
        <section className="policy-card">
          <div className="policy-card-title">
            <WalletCards aria-hidden="true" className="policy-icon" size={20} />
            <div>
              <h2>Cash protection</h2>
              <p>Preserve cash after a purchase.</p>
            </div>
          </div>
          <label className="policy-toggle">
            <input
              defaultChecked={enabledRules.cash}
              name="enabledCash"
              type="checkbox"
            />
            Enable cash reserve
          </label>
          <label className="field-label">
            Minimum cash reserve (%)
            <input
              className="field-input"
              defaultValue={activeProfile.config.minCashReservePct}
              max={100}
              min={0}
              name="minCashReservePct"
              required
              step="0.01"
              type="number"
            />
          </label>
        </section>
        <section className="policy-card">
          <div className="policy-card-title">
            <ShieldCheck aria-hidden="true" className="policy-icon" size={20} />
            <div>
              <h2>Order boundaries</h2>
              <p>Limit the size and direction of a trade.</p>
            </div>
          </div>
          <label className="policy-toggle">
            <input
              defaultChecked={enabledRules.order}
              name="enabledOrder"
              type="checkbox"
            />
            Enable order boundaries
          </label>
          <label className="field-label">
            Maximum trade value (USD)
            <input
              className="field-input"
              defaultValue={(
                activeProfile.config.maxOrderNotionalCents / 100
              ).toFixed(2)}
              min={0.01}
              name="maxOrderNotional"
              placeholder="1000.00"
              required
              step="0.01"
              type="number"
            />
          </label>
          <div
            aria-labelledby="allowed-actions-label"
            className="policy-actions"
          >
            <span className="field-label" id="allowed-actions-label">
              Allowed actions
            </span>
            <div className="flex gap-4">
              {(["buy", "sell"] as const).map((action) => (
                <label
                  className="flex items-center gap-1.5 text-sm"
                  key={action}
                >
                  <input
                    defaultChecked={activeProfile.config.allowedActions.includes(
                      action,
                    )}
                    name="allowedActions"
                    type="checkbox"
                    value={action}
                  />
                  <span className="capitalize">{action}</span>
                </label>
              ))}
            </div>
          </div>
        </section>
        <section className="policy-card">
          <div className="policy-card-title">
            <Ban aria-hidden="true" className="policy-icon" size={20} />
            <div>
              <h2>Restricted symbols</h2>
              <p>Always block the tickers you name.</p>
            </div>
          </div>
          <label className="policy-toggle">
            <input
              defaultChecked={enabledRules.restricted}
              name="enabledRestricted"
              type="checkbox"
            />
            Enable restricted symbols
          </label>
          <label className="field-label">
            Excluded tickers
            <input
              className="field-input uppercase"
              defaultValue={activeProfile.config.excludedTickers.join(", ")}
              name="excludedTickers"
              placeholder="GME, TSLA"
            />
            <span className="mt-2 block text-xs font-normal text-slate-500">
              Separate tickers with commas.
            </span>
          </label>
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
        <button
          className="button-primary"
          disabled={status === "saving"}
          type="submit"
        >
          {status === "saving" ? "Saving…" : "Save new version"}
        </button>
        <p aria-live="polite" className="text-sm text-slate-600">
          {status === "saved"
            ? `Version ${savedVersion} saved. Earlier checks keep the rules they used.`
            : status === "error"
              ? "Your rules could not be saved. Check the fields and try again."
              : savedVersion
                ? `Current version ${savedVersion}`
                : "No rules saved yet."}
        </p>
      </div>

      <AlertDialog.Root
        open={confirmingDeletion}
        onOpenChange={setConfirmingDeletion}
      >
        <AlertDialog.Portal container={confirmationContainer}>
          <AlertDialog.Overlay className="profile-modal-backdrop" />
          <AlertDialog.Content
            className="profile-modal"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (deleteProfileButton.current?.disabled) {
                document.getElementById("policy-profile-name")?.focus();
              } else {
                deleteProfileButton.current?.focus();
              }
            }}
          >
            <AlertDialog.Title asChild>
              <h2>Delete “{activeProfile.name}”?</h2>
            </AlertDialog.Title>
            <AlertDialog.Description asChild>
              <p>
                This removes the profile from this browser. Your saved rules and
                past decision records will remain unchanged.
              </p>
            </AlertDialog.Description>
            <div className="profile-modal-actions">
              <AlertDialog.Cancel asChild>
                <button className="button-secondary" type="button">
                  Keep profile
                </button>
              </AlertDialog.Cancel>
              <AlertDialog.Action asChild>
                <button
                  className="button-danger"
                  onClick={deleteActiveProfile}
                  type="button"
                >
                  Delete profile
                </button>
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </form>
  );
}
