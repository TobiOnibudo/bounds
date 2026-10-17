export const PRODUCT = {
  name: "Bounds",
  descriptor: "a shadow-mode investing agent",
  tagline: "Stays inside the lines you draw.",
  description:
    "Bounds proposes hypothetical trades, checks them against your mandate, and explains every decision.",
  simulationNotice:
    "Simulation only. This app never places trades and is not investment advice.",
} as const;

export const DEFAULT_DATA_FRESHNESS_MINUTES = 15;
export const PROVIDER_TIMEOUT_MS = 10_000;
export const MODEL_TIMEOUT_MS = 20_000;

export function pageTitle(page?: string): string {
  return page ? `${page} | ${PRODUCT.name}` : PRODUCT.name;
}
