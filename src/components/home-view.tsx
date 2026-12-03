"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  FileCheck2,
  LockKeyhole,
  ClipboardPenLine,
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
          Check result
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
    icon: ClipboardPenLine,
    short: "Trade",
    title: "Enter your trade",
    description: "Choose a stock, buy or sell, shares, and price.",
  },
  {
    icon: SlidersHorizontal,
    short: "Check",
    title: "Check your rules",
    description: "Check cash, position size, and trading limits.",
  },
  {
    icon: FileCheck2,
    short: "Review",
    title: "Understand the result",
    description: "See the reasons, risks, and portfolio impact.",
  },
];

export function HomeView({
  authError,
  dataDeleted,
}: {
  authError: boolean;
  dataDeleted: boolean;
}) {
  const [view, setView] = useState<"overview" | "how">("overview");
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
      <nav
        className="public-mobile-switch home-view-switch"
        aria-label="Home page sections"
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
          aria-pressed={view === "how"}
          onClick={() => setView("how")}
        >
          How it works
        </button>
      </nav>
      <div className="home-layout" data-view={view}>
        <section className="home-intro">
          <h1>Check the trade. Know the reasons.</h1>
          <p>
            You propose a trade. Bounds checks your portfolio and rules, then
            explains the result before you decide.
          </p>
        </section>
        <aside className="home-safety">
          <h2>Your idea, checked against your rules.</h2>
          <ol>
            {steps.map(({ icon: Icon, title, description }) => (
              <li key={title}>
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
              Check my trade <ArrowRight aria-hidden="true" size={16} />
            </a>
            <Link className="button-secondary" href="/demo">
              Try a sample trade
            </Link>
          </div>
          <p className="home-access">
            <LockKeyhole aria-hidden="true" size={14} />
            Connect with SnapTrade. Read-only access.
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
            A trade idea is only the start of a decision. Bounds helps you check
            whether it fits the limits you set and understand how it would
            change your portfolio.
          </p>
          <p>
            You enter the trade. Bounds checks your connected account and active
            rules, simulates the impact, and saves the reasons. You decide what
            to do; Bounds never places an order.
          </p>
        </section>
        <section className="about-principles">
          <h2>Design principles</h2>
          <ul>
            {[
              "Your trade is checked against explicit rules.",
              "If a check cannot complete, the outcome is blocked.",
              "Your rules only change when you update them.",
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
