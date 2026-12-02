"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  FileCheck2,
  LockKeyhole,
  Plug,
  SlidersHorizontal,
  SquareDashedBottom,
} from "lucide-react";
import { PRODUCT } from "@/lib/config";
import { DemoCheck } from "@/components/demo-check";

export function DemoWorkspace() {
  const [view, setView] = useState("trade");
  return (
    <div
      className="demo-workspace"
      data-view={view}
      onSubmitCapture={() => setView("result")}
    >
      <div
        className="public-mobile-switch"
        role="group"
        aria-label="Demo workspace"
      >
        <button
          type="button"
          aria-pressed={view === "trade"}
          onClick={() => setView("trade")}
        >
          Sample trade
        </button>
        <button
          type="button"
          aria-pressed={view === "result"}
          onClick={() => setView("result")}
        >
          Policy result
        </button>
      </div>
      <DemoCheck />
    </div>
  );
}

function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link className="public-brand" href={href}>
      <SquareDashedBottom aria-hidden="true" size={25} strokeWidth={1.7} />
      {PRODUCT.name}
    </Link>
  );
}

const steps = [
  {
    icon: Plug,
    short: "Connect",
    title: "Connect your portfolio",
    description:
      "Read a connected portfolio through a read-scoped OAuth grant.",
  },
  {
    icon: SlidersHorizontal,
    short: "Boundaries",
    title: "Set your boundaries",
    description:
      "Let Bounds propose, then let deterministic code enforce the mandate.",
  },
  {
    icon: FileCheck2,
    short: "Review",
    title: "Review every decision",
    description:
      "Simulate the result and preserve an immutable decision record.",
  },
];

export function HomeView({
  authError,
  dataDeleted,
}: {
  authError: boolean;
  dataDeleted: boolean;
}) {
  const [view, setView] = useState("overview");
  const [step, setStep] = useState(0);
  return (
    <main className="public-page home-page">
      <header className="public-header">
        <Brand />
        <nav aria-label="Main navigation">
          <Link href="/about">About</Link>
          <Link href="/demo">
            Try demo <ArrowRight aria-hidden="true" size={15} />
          </Link>
        </nav>
      </header>
      <div
        className="public-mobile-switch"
        role="group"
        aria-label="Explore Bounds"
      >
        <button
          type="button"
          aria-pressed={view === "overview"}
          onClick={() => setView("overview")}
        >
          Overview
        </button>
        <button
          type="button"
          aria-pressed={view === "safety"}
          onClick={() => setView("safety")}
        >
          How it works
        </button>
      </div>
      <div className="home-layout" data-view={view}>
        <section className="home-intro">
          <h1>Investing decisions, kept inside the lines you draw.</h1>
          <p>
            Bounds proposes trades, checks them against the limits you set, and
            explains every decision before you review the result.
          </p>
        </section>
        <aside className="home-safety">
          <h2>A deliberate safety boundary</h2>
          <div
            className="home-step-switch"
            role="group"
            aria-label="Safety steps"
          >
            {steps.map(({ short }, index) => (
              <button
                key={short}
                type="button"
                aria-pressed={step === index}
                onClick={() => setStep(index)}
              >
                {index + 1}. {short}
              </button>
            ))}
          </div>
          <ol>
            {steps.map(({ icon: Icon, title, description }, index) => (
              <li key={title} data-active={step === index}>
                <span className="home-step-icon">
                  <Icon aria-hidden="true" size={19} strokeWidth={1.6} />
                </span>
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </aside>
        <div className="home-actions">
          <div className="home-buttons">
            <a className="button-primary" href="/api/auth/login">
              Sign in with SnapTrade <ArrowRight aria-hidden="true" size={16} />
            </a>
            <Link className="button-secondary" href="/demo">
              Try the interactive demo
            </Link>
          </div>
          <p className="home-access">
            <LockKeyhole aria-hidden="true" size={14} />
            Your portfolio connects through read-scoped access.
          </p>
          {authError ? (
            <p role="alert" className="home-notice text-rose-800">
              Sign-in could not be completed. Please try again.
            </p>
          ) : null}
          {dataDeleted ? (
            <p role="status" className="home-notice text-emerald-900">
              Your Bounds data was deleted.
            </p>
          ) : null}
        </div>
      </div>
    </main>
  );
}

export function AboutView({ authenticated }: { authenticated: boolean }) {
  const [view, setView] = useState("story");
  const href = authenticated ? "/portfolio" : "/";
  return (
    <main className="public-page about-page">
      <header className="public-header">
        <Brand href={href} />
        <Link className="text-sm font-semibold text-emerald-900" href={href}>
          {authenticated ? "Back to portfolio" : "Back home"}
        </Link>
      </header>
      <h1>Why Bounds exists</h1>
      <div
        className="public-mobile-switch"
        role="group"
        aria-label="About Bounds"
      >
        <button
          type="button"
          aria-pressed={view === "story"}
          onClick={() => setView("story")}
        >
          The idea
        </button>
        <button
          type="button"
          aria-pressed={view === "principles"}
          onClick={() => setView("principles")}
        >
          Design principles
        </button>
      </div>
      <div className="about-layout" data-view={view}>
        <section className="about-story">
          <h2 className="sr-only">The idea</h2>
          <p>
            Many self-directed investors know the basics but burn out on a
            constant stream of small decisions. Bounds is the smallest, safest
            slice of a larger idea: an agent that proposes, explains, and
            eventually acts within boundaries you set.
          </p>
          <p>
            Today it reads one account, accepts structured decision rules,
            generates one proposal, applies deterministic checks, simulates the
            result, and stores an immutable record.
          </p>
        </section>
        <section className="about-principles">
          <h2>Design principles</h2>
          <ul>
            {[
              "Bounds can suggest an action; deterministic code decides.",
              "If a check cannot complete, the outcome is blocked.",
              "The mandate never widens silently.",
              "Doing nothing is always an explicit alternative.",
              "Past rationale is never rewritten with hindsight.",
            ].map((principle, index) => (
              <li key={principle}>
                <span aria-hidden="true">0{index + 1}</span>
                {principle}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
