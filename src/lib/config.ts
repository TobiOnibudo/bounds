export const PRODUCT = {
  name: "Bounds",
  descriptor: "a trade decision checker",
  tagline: "Stays inside the lines you draw.",
  description:
    "Propose a trade. Bounds checks it against your portfolio and rules, then explains the result.",
} as const;

export const DEFAULT_DATA_FRESHNESS_MINUTES = 15;
export const PROVIDER_TIMEOUT_MS = 10_000;
export const MODEL_TIMEOUT_MS = 35_000;

export function pageTitle(page?: string): string {
  return page ? `${page} | ${PRODUCT.name}` : PRODUCT.name;
}
