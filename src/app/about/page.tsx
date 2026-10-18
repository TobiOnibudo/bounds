import type { Metadata } from "next";
import Link from "next/link";

import { pageTitle, PRODUCT } from "@/lib/config";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: pageTitle("About") };

export default async function AboutPage() {
  const session = await getSession();
  const returnHref = session.auth ? "/portfolio" : "/";
  return (
    <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:h-screen lg:overflow-hidden lg:py-10">
      <header className="flex items-center">
        <Link
          className="font-serif text-3xl font-semibold tracking-tight"
          href={returnHref}
        >
          {PRODUCT.name}
        </Link>
        <Link
          className="ml-auto text-sm font-semibold text-emerald-900"
          href="/"
        >
          {session.auth ? "Back to portfolio" : "Back home"}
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

        <section className="lg:col-span-7">
          <h2 className="section-heading">Design principles</h2>
          <ul className="mt-5 space-y-4 text-sm leading-6 text-slate-700">
            <li>The model proposes; deterministic code decides.</li>
            <li>If a check cannot complete, the outcome is blocked.</li>
            <li>The mandate never widens silently.</li>
            <li>Doing nothing is always an explicit alternative.</li>
            <li>Past rationale is never rewritten with hindsight.</li>
          </ul>
        </section>
      </div>
    </main>
  );
}
