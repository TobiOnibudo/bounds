import Link from "next/link";

import { PRODUCT } from "@/lib/config";
import { PauseControl } from "@/components/pause-control";

const navigation = [
  ["Portfolio", "/portfolio"],
  ["Rules", "/mandate"],
  ["Decisions", "/decisions"],
  ["About", "/about"],
] as const;

export function AppHeader({ active }: { active?: string }) {
  return (
    <header className="border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex min-h-16 max-w-[1440px] items-center gap-4 px-5 sm:min-h-18 sm:gap-8 sm:px-8">
        <Link
          className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl"
          href="/"
        >
          {PRODUCT.name}
        </Link>
        <nav
          aria-label="Primary"
          className="ml-auto hidden self-stretch md:flex"
        >
          {navigation.map(([label, href]) => (
            <Link
              aria-current={active === label ? "page" : undefined}
              className={`flex items-center border-b-2 px-5 text-sm font-medium transition-colors ${
                active === label
                  ? "border-emerald-800 text-slate-950"
                  : "border-transparent text-slate-600 hover:text-slate-950"
              }`}
              href={href}
              key={href}
            >
              {label}
            </Link>
          ))}
        </nav>
        <PauseControl />
        <Link
          className="hidden text-sm font-medium text-slate-600 hover:text-slate-950 lg:inline"
          href="/settings"
        >
          Data settings
        </Link>
        <form action="/api/auth/logout" method="post">
          <button className="text-sm font-medium text-slate-700 hover:text-slate-950">
            Sign out
          </button>
        </form>
      </div>
      <nav
        aria-label="Mobile primary"
        className="flex border-t border-slate-100 px-5 sm:px-8 md:hidden"
      >
        {navigation.slice(0, 3).map(([label, href]) => (
          <Link
            aria-current={active === label ? "page" : undefined}
            className={`flex-1 border-b-2 py-3 text-center text-xs font-semibold transition-colors ${
              active === label
                ? "border-emerald-800 text-emerald-900"
                : "border-transparent text-slate-500"
            }`}
            href={href}
            key={href}
          >
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
