export default function PortfolioLoading() {
  return (
    <main
      aria-busy="true"
      className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8"
    >
      <p className="text-sm text-slate-500">Loading your portfolio…</p>
      <div className="mt-5 h-96 animate-pulse border border-slate-200 bg-slate-50" />
    </main>
  );
}
