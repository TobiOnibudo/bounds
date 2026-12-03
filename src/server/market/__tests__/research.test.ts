import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({ quotes: vi.fn(), search: vi.fn() }));
vi.mock("openai", () => ({
  default: class {
    static APIError = class extends Error {};
    responses = { create: mock.search };
  },
}));
vi.mock("yahoo-finance2", () => ({
  default: class {
    quote = mock.quotes;
  },
}));
vi.mock("@/lib/env", () => ({
  getServerEnv: () => ({
    OPENAI_API_KEY: "test-key",
    OPENAI_MODEL: "test-model",
  }),
}));
import { researchMarket } from "@/server/market/research";

const text = "A filing reports higher operating costs.[1]";
const citedResponse = {
  status: "completed",
  output: [
    { type: "web_search_call", status: "completed" },
    {
      type: "message",
      content: [
        {
          type: "output_text",
          text,
          annotations: [
            {
              type: "url_citation",
              start_index: text.length - 3,
              end_index: text.length,
              title: "Company filing",
              url: "https://example.com/filing",
            },
          ],
        },
      ],
    },
  ],
};

describe("market research providers", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mock.search.mockResolvedValue(citedResponse);
    mock.quotes.mockResolvedValue([
      {
        symbol: "XLE",
        currency: "USD",
        regularMarketPrice: 60,
        regularMarketTime: new Date("2026-12-02T21:00:00Z"),
      },
    ]);
  });
  it("returns cited findings and dated prices for the chosen sector", async () => {
    const result = await researchMarket({
      sector: "energy",
      question: "Demand risks?",
      tickers: [],
    });
    expect(result.status).toBe("available");
    expect(result.findings[0]?.source.url).toBe("https://example.com/filing");
    expect(result.prices[0]?.priceCents).toBe(6000);
    expect(mock.quotes).toHaveBeenCalledWith(["XLE"], expect.any(Object));
    const request = mock.search.mock.calls[0]?.[0];
    expect(request.input[1].content).toContain("Demand risks?");
    expect(request.tool_choice).toBe("required");
    expect(request.store).toBe(false);
  });
  it("keeps research usable when prices fail, without inventing a price", async () => {
    mock.quotes.mockRejectedValue(new Error("Rate limited"));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const result = await researchMarket({
      sector: "energy",
      question: "",
      tickers: [],
    });
    expect(result.status).toBe("limited");
    expect(result.prices).toEqual([]);
    expect(result.findings).toHaveLength(1);
    expect(result.missingInfo[0]).toContain("price");
  });
  it("reports unavailable when neither source returns usable data", async () => {
    mock.search.mockRejectedValue(new Error("Unavailable"));
    mock.quotes.mockResolvedValue([
      {
        symbol: "XLE",
        currency: "CAD",
        regularMarketPrice: 60,
        regularMarketTime: new Date(),
      },
    ]);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const result = await researchMarket({
      sector: "energy",
      question: "",
      tickers: [],
    });
    expect(result.status).toBe("unavailable");
    expect(result.findings).toEqual([]);
    expect(result.missingInfo).toHaveLength(2);
  });
});
