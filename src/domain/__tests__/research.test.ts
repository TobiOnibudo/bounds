import { describe, expect, it } from "vitest";
import { citedFindings, MarketResearchSchema } from "@/domain/research";

describe("cited research", () => {
  it("does not attach the first article citation to an uncited price widget", () => {
    const prefix = "Stock market information\nPrice: $100\n\n";
    const claim = "An official filing describes lower demand.";
    const marker = "[source]";
    const text = prefix + claim + marker;
    const result = citedFindings(text, [
      {
        start: prefix.length + claim.length,
        end: text.length,
        title: "Official filing",
        url: "https://example.com/filing",
      },
    ]);
    expect(result).toEqual([
      {
        text: claim,
        source: { title: "Official filing", url: "https://example.com/filing" },
      },
    ]);
  });
  it("rejects unsafe URLs, invalid citation offsets and unsupported claims", () => {
    expect(citedFindings("Uncited claim", [])).toEqual([]);
    expect(
      citedFindings("Claim [x]", [
        { start: 6, end: 9, title: "Invalid", url: "javascript:alert(1)" },
      ]),
    ).toEqual([]);
    expect(
      citedFindings("Claim", [
        { start: 6, end: 9, title: "Invalid", url: "https://example.com" },
      ]),
    ).toEqual([]);
  });
  it("preserves long cited text across readable chunks", () => {
    const text = "A reported fact. ".repeat(50);
    const result = citedFindings(text + "[x]", [
      {
        start: text.length,
        end: text.length + 3,
        title: "Source",
        url: "https://example.com/fact",
      },
    ]);
    expect(result.map((item) => item.text).join(" ")).toBe(text.trim());
    expect(result.every((item) => item.text.length <= 220)).toBe(true);
  });
  it("rejects malformed and non-USD research prices", () => {
    expect(
      MarketResearchSchema.safeParse({
        sector: "Energy",
        question: "",
        checkedAt: new Date().toISOString(),
        status: "available",
        findings: [],
        missingInfo: [],
        prices: [
          {
            ticker: "XLE",
            priceCents: -1,
            currency: "CAD",
            asOf: new Date().toISOString(),
          },
        ],
      }).success,
    ).toBe(false);
  });
});
