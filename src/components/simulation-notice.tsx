import { PRODUCT } from "@/lib/config";

export function SimulationNotice() {
  return (
    <div className="flex items-start gap-3 border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
      <svg
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0"
        fill="none"
        viewBox="0 0 24 24"
      >
        <path
          d="M12 8v5m0 3h.01M10.3 3.8 2.6 17.1A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.9L13.7 3.8a2 2 0 0 0-3.4 0Z"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.8"
        />
      </svg>
      <p>{PRODUCT.simulationNotice}</p>
    </div>
  );
}
