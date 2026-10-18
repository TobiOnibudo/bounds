import { describe, expect, it } from "vitest";

import { divideMoney, dollarsToCents, multiplyMoney } from "@/domain/money";

describe("money", () => {
  it("rounds dollar input to integer cents", () => {
    expect(dollarsToCents("10.005")).toBe(1001);
    expect(dollarsToCents("10.004")).toBe(1000);
  });

  it("handles fractional shares without binary floating point", () => {
    expect(multiplyMoney("1.2345", 10_001)).toBe(12_346);
    expect(divideMoney(12_346, 10_001)).toBe("1.23447655");
  });
});
