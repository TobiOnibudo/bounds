import Link from "next/link";

import { SimulationNotice } from "@/components/simulation-notice";
import { PRODUCT } from "@/lib/config";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;

  return (
    <main className="min-h-screen bg-white">
      <header className="mx-auto flex min-h-20 max-w-7xl items-center px-5 sm:px-8">
        <Link
          className="font-serif text-3xl font-semibold tracking-tight"
          href="/"
        >
          {PRODUCT.name}
        </Link>
        <Link
          className="ml-auto text-sm font-medium text-slate-600 hover:text-slate-950"
          href="/about"
        >
          About
        </Link>
      </header>

      <div className="mx-auto grid max-w-7xl gap-12 px-5 pt-12 pb-16 sm:px-8 lg:grid-cols-12 lg:pt-24 lg:pb-24">
        <section className="lg:col-span-7">
          <h1 className="max-w-4xl font-serif text-5xl leading-[1.02] font-semibold tracking-[-0.045em] text-slate-950 sm:text-7xl">
            Investing decisions, kept inside the lines you draw.
          </h1>
          <p className="mt-8 max-w-2xl text-xl leading-8 text-slate-600">
            Bounds proposes trades, checks them against the limits you set, and
            explains every decision. It runs in shadow mode: it simulates, and
            never places an order.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-5">
            <a className="button-primary" href="/api/auth/login">
              Sign in with SnapTrade
            </a>
            <Link
              className="text-sm font-semibold text-emerald-900"
              href="/about"
            >
              How Bounds works →
            </Link>
          </div>
          {query.auth_error ? (
            <p className="mt-5 border-l-2 border-rose-600 pl-3 text-sm text-rose-800">
              Sign-in could not be completed. Please try again.
            </p>
          ) : null}
          {query.data_deleted ? (
            <p className="mt-5 border-l-2 border-emerald-700 pl-3 text-sm text-emerald-900">
              Your Bounds data was deleted.
            </p>
          ) : null}
        </section>

        <aside className="lg:col-span-5 lg:pt-3">
          <div className="boundary-panel boundary-accent">
            <p className="font-serif text-2xl font-semibold">
              A deliberate safety boundary
            </p>
            <ol className="mt-6 space-y-5 text-sm leading-6 text-slate-700">
              <li className="flex gap-4">
                <span className="font-serif text-xl text-emerald-800">01</span>
                Read a connected portfolio through a read-scoped OAuth grant.
              </li>
              <li className="flex gap-4">
                <span className="font-serif text-xl text-emerald-800">02</span>
                Let a model propose, then let deterministic code enforce the
                mandate.
              </li>
              <li className="flex gap-4">
                <span className="font-serif text-xl text-emerald-800">03</span>
                Simulate the result and preserve an immutable decision record.
              </li>
            </ol>
          </div>
        </aside>
      </div>

      <div className="mx-auto max-w-7xl px-5 pb-8 sm:px-8">
        <SimulationNotice />
        <p className="mt-5 max-w-3xl text-sm leading-6 text-slate-500">
          Bounds is the smallest, safest slice of a larger idea: an agent that
          proposes, explains, and eventually acts within boundaries you set.
          Live execution is not built.
        </p>
      </div>
    </main>
  );
}
