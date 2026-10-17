export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl items-center px-6 py-20">
      <div className="max-w-2xl">
        <p className="mb-8 font-serif text-3xl font-semibold">Bounds</p>
        <h1 className="font-serif text-5xl leading-tight font-semibold tracking-tight sm:text-6xl">
          Investing decisions, kept inside the lines you draw.
        </h1>
        <p className="mt-7 max-w-xl text-lg leading-8 text-slate-600">
          Bounds proposes trades, checks them against the limits you set, and
          explains every decision. It runs in shadow mode: it simulates, and
          never places an order.
        </p>
      </div>
    </main>
  );
}
