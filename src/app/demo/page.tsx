import type { Metadata } from "next";
import Link from "next/link";
import { DemoCheck } from "@/components/demo-check";
import { PRODUCT, pageTitle } from "@/lib/config";

export const metadata: Metadata = { title: pageTitle("Interactive demo") };
export default function DemoPage() {
  return (
    <main className="demo-page">
      <header className="demo-header">
        <Link
          className="font-serif text-2xl font-semibold tracking-tight"
          href="/"
        >
          {PRODUCT.name}
        </Link>
        <Link className="button-secondary" href="/">
          Back home
        </Link>
      </header>
      <section className="demo-copy">
        <h1>See the policy engine decide.</h1>
        <p>
          Test a synthetic trade without connecting an account. The demo is
          illustrative and never places an order.
        </p>
      </section>
      <DemoCheck />
      <section className="demo-flow" aria-label="How it works">
        <span>Your exact trade</span>
        <span>Deterministic guardrails</span>
        <span>Accepted or blocked</span>
        <span>Immutable record</span>
      </section>
    </main>
  );
}
