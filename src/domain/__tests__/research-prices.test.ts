import { describe, expect, it } from "vitest";
import { assessResearchPrice } from "@/domain/research-prices";

const now = new Date("2026-12-03T05:32:00Z");
const price = {
  ticker: "MSFT",
  priceCents: 40_000,
  currency: "USD" as const,
  asOf: "2026-12-02T21:00:00Z",
};

describe("research price estimates", () => {
  it("keeps an overnight reported price available with an explicit dated estimate", () => {
    const result = assessResearchPrice(price, now, 15);
    expect(result.usable).toBe(true);
    if (!result.usable) throw new Error("Expected a research estimate");
    expect(result.estimate?.priceAsOf).toBe(price.asOf);
    expect(result.estimate?.notice).toContain("Update the price");
  });
  it("keeps recent quotes separate from delayed estimates", () => {
    expect(
      assessResearchPrice({ ...price, asOf: now.toISOString() }, now, 15),
    ).toEqual({ usable: true });
  });
  it("allows a bounded weekend research estimate", () => {
    expect(
      assessResearchPrice(
        { ...price, asOf: "2026-12-04T21:00:00Z" },
        new Date("2026-12-07T13:00:00Z"),
        15,
      ).usable,
    ).toBe(true);
  });
  it.each([
    { ...price, asOf: "2020-01-01T00:00:00Z" },
    { ...price, asOf: "2026-12-04T21:00:00Z" },
    { ...price, asOf: "not-a-date" },
    { ...price, priceCents: 0 },
  ])(
    "rejects unusable price data rather than labelling it an estimate: %o",
    (invalid) => {
      expect(assessResearchPrice(invalid, now, 15).usable).toBe(false);
    },
  );
});
