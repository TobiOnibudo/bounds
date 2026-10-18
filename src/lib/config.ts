export const PRODUCT = {
  name: "Bounds",
  descriptor: "an investing decision agent",
  tagline: "Stays inside the lines you draw.",
  description:
    "Bounds proposes trades, checks them against your mandate, and explains every decision.",
} as const;

export const DEFAULT_DATA_FRESHNESS_MINUTES = 15;
export const PROVIDER_TIMEOUT_MS = 10_000;
export const MODEL_TIMEOUT_MS = 20_000;

export function pageTitle(page?: string): string {
  return page ? `${page} | ${PRODUCT.name}` : PRODUCT.name;
}
