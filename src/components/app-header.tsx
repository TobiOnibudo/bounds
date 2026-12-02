import Link from "next/link";
import { ArrowUpRight, Settings2, SquareDashedBottom } from "lucide-react";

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
    <header className="app-header border-b border-slate-200 bg-white">
      <div className="mx-auto flex min-h-16 max-w-[1440px] flex-wrap items-center gap-3 px-4 py-3 sm:gap-5 sm:px-6">
        <Link
          className="mr-auto flex items-center gap-2.5 font-serif text-2xl font-semibold tracking-tight"
          href="/"
        >
          <SquareDashedBottom
            aria-hidden="true"
            className="size-7 text-emerald-800"
          />
          {PRODUCT.name}
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {navigation.map(([label, href]) => (
            <Link
              aria-current={active === label ? "page" : undefined}
              className={`flex min-h-10 items-center rounded-lg px-3 text-sm font-medium transition-colors ${
                active === label
                  ? "bg-emerald-50 text-emerald-900"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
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
          aria-label="Data settings"
          aria-current={active === "Settings" ? "page" : undefined}
          className="flex size-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950"
          href="/settings"
        >
          <Settings2 aria-hidden="true" size={18} />
        </Link>
        <form action="/api/auth/logout" method="post">
          <button className="flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-950">
            Sign out
            <ArrowUpRight aria-hidden="true" size={15} />
          </button>
        </form>
      </div>
      <nav
        aria-label="Mobile primary"
        className="flex overflow-x-auto border-t border-slate-100 px-4 sm:px-6 lg:hidden"
      >
        {navigation.map(([label, href]) => (
          <Link
            aria-current={active === label ? "page" : undefined}
            className={`min-w-16 flex-1 border-b-2 px-2 py-3 text-center text-xs font-semibold transition-colors ${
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
