import type { Proposal } from "@/domain/decision";
import type { MarketResearch } from "@/domain/research";

// A bounded research estimate can span a weekend. It is never a current-price
// trade approval; the normal trade check retains its shorter freshness limit.
const MAX_RESEARCH_PRICE_AGE_MS = 4 * 24 * 60 * 60_000;

export function assessResearchPrice(
  price: MarketResearch["prices"][number],
  now: Date,
  freshnessMinutes: number,
):
  | { usable: false; reason: string }
  | { usable: true; estimate?: Proposal["researchEstimate"] } {
  const timestamp = new Date(price.asOf);
  const age = now.getTime() - timestamp.getTime();
  if (
    !Number.isSafeInteger(price.priceCents) ||
    price.priceCents <= 0 ||
    !Number.isFinite(age) ||
    age < 0 ||
    age > MAX_RESEARCH_PRICE_AGE_MS
  ) {
    return {
      usable: false,
      reason:
        "The reported price is missing, invalid or over four days old. Refresh the research or enter a current price to check a trade.",
    };
  }
  if (age <= freshnessMinutes * 60_000) return { usable: true };
  return {
    usable: true,
    estimate: {
      priceAsOf: price.asOf,
      notice: `Research estimate using the last reported price from ${timestamp.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC. Update the price before checking this trade.`,
    },
  };
}
