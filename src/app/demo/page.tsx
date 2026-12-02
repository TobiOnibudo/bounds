import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, SquareDashedBottom } from "lucide-react";
import { DemoWorkspace } from "@/components/home-view";
import { PRODUCT, pageTitle } from "@/lib/config";
import "../public-layout.css";

export const metadata: Metadata = { title: pageTitle("Interactive demo") };
export default function DemoPage() {
  return (
    <main className="demo-page public-demo">
      <header className="demo-header">
        <Link
          className="flex items-center gap-2.5 font-serif text-2xl font-semibold tracking-tight"
          href="/"
        >
          <SquareDashedBottom
            aria-hidden="true"
            className="size-7 text-emerald-800"
          />
          {PRODUCT.name}
        </Link>
        <Link className="button-secondary" href="/">
          <ArrowLeft aria-hidden="true" size={16} />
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
      <DemoWorkspace />
    </main>
  );
}
