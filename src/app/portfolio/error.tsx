"use client";

export default function PortfolioError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-20 text-center">
      <h1 className="page-heading">We couldn’t load your portfolio</h1>
      <p className="mt-3 text-slate-600">
        No unavailable value has been replaced with zero. Please try again.
      </p>
      <button className="button-primary mt-6" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
