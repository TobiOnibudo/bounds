import { describe, expect, it } from "vitest";

import { pageTitle, PRODUCT } from "@/lib/config";

describe("product config", () => {
  it("keeps product naming in one source of truth", () => {
    expect(pageTitle()).toBe(PRODUCT.name);
    expect(pageTitle("Portfolio")).toBe("Portfolio | Bounds");
  });
});
