import type { Metadata } from "next";
import Link from "next/link";

import { pageTitle, PRODUCT } from "@/lib/config";

export const metadata: Metadata = { title: pageTitle("About") };

const roadmap = [
  "An order-intent state machine with idempotency and reconciliation",
  "Webhook- and event-driven monitoring",
  "Richer evidence sources for bounded classification",
  "An evaluation harness against rules-only and plain-model baselines",
  "Multi-account support",
];

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:h-screen lg:overflow-hidden lg:py-10">
      <header className="flex items-center">
        <Link
          className="font-serif text-3xl font-semibold tracking-tight"
          href="/"
        >
          {PRODUCT.name}
        </Link>
        <Link
          className="ml-auto text-sm font-semibold text-emerald-900"
          href="/"
        >
          Back home
        </Link>
      </header>

      <div className="mt-10 grid gap-x-10 gap-y-8 lg:grid-cols-12">
        <section className="lg:col-span-5">
          <h1 className="font-serif text-5xl leading-[1.04] font-semibold tracking-[-0.04em] sm:text-6xl">
            Why Bounds exists
          </h1>
          <p className="mt-5 text-lg leading-8 text-slate-600">
            Many self-directed investors know the basics but burn out on a
            constant stream of small decisions. Bounds is the smallest, safest
            slice of a larger idea: an agent that proposes, explains, and
            eventually acts within boundaries you set.
          </p>
          <p className="mt-5 border-l-2 border-emerald-700 pl-4 text-sm leading-6 text-slate-700">
            Today it reads one account, accepts a structured mandate, generates
            one shadow-mode proposal, applies deterministic checks, simulates
            the result, and stores an immutable record. It never trades.
          </p>
        </section>

        <section className="lg:col-span-3">
          <h2 className="section-heading">Design principles</h2>
          <ul className="mt-5 space-y-4 text-sm leading-6 text-slate-700">
            <li>The model proposes; deterministic code decides.</li>
            <li>If a check cannot complete, the outcome is blocked.</li>
            <li>The mandate never widens silently.</li>
            <li>Doing nothing is always an explicit alternative.</li>
            <li>Past rationale is never rewritten with hindsight.</li>
          </ul>
        </section>

        <section className="border-l border-slate-200 pl-7 lg:col-span-4">
          <h2 className="section-heading">What I’d explore next</h2>
          <ul className="mt-5 space-y-3">
            {roadmap.map((item) => (
              <li className="text-sm leading-5 text-slate-700" key={item}>
                <span className="mr-2 font-semibold text-amber-700">
                  Not built yet
                </span>
                {item}
              </li>
            ))}
          </ul>
          <p className="mt-5 text-xs leading-5 text-slate-500">
            Live execution would require a trading-capable integration and
            regulatory review. This version stays deliberately in shadow mode.
          </p>
        </section>
      </div>
    </main>
  );
}
