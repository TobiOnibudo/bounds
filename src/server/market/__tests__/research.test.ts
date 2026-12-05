import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({
  quotes: vi.fn(),
  search: vi.fn(),
  holdings: vi.fn(),
  parse: vi.fn(),
}));
vi.mock("openai", () => ({
  default: class {
    static APIError = class extends Error {};
    responses = { create: mock.search, parse: mock.parse };
  },
}));
vi.mock("yahoo-finance2", () => ({
  default: class {
    quote = mock.quotes;
    quoteSummary = mock.holdings;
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
    mock.holdings.mockResolvedValue({ topHoldings: { holdings: [] } });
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
    mock.holdings.mockResolvedValue({
      topHoldings: {
        holdings: [
          { symbol: "XOM", holdingName: "Exxon Mobil", holdingPercent: 0.2 },
        ],
      },
    });
    mock.quotes.mockResolvedValue([
      {
        symbol: "XOM",
        quoteType: "EQUITY",
        currency: "USD",
        regularMarketPrice: 100,
        regularMarketTime: new Date("2026-12-02T21:00:00Z"),
      },
      {
        symbol: "XLE",
        quoteType: "ETF",
        currency: "USD",
        regularMarketPrice: 60,
        regularMarketTime: new Date("2026-12-02T21:00:00Z"),
      },
    ]);
    const result = await researchMarket({
      sector: "energy",
      question: "Demand risks?",
      tickers: [],
    });
    expect(result.status).toBe("available");
    expect(
      result.findings.some(
        (item) => item.source.url === "https://example.com/filing",
      ),
    ).toBe(true);
    expect(result.candidates?.map((item) => item.ticker)).toEqual(["XOM"]);
    expect(result.prices[0]?.priceCents).toBe(10000);
    expect(mock.quotes).toHaveBeenCalledWith(
      ["XOM", "XLE"],
      expect.any(Object),
    );
    expect(mock.holdings).toHaveBeenCalledWith("XLE", {
      modules: ["topHoldings"],
    });
    const request = mock.search.mock.calls[0]?.[0];
    expect(request.input[1].content).toContain("Demand risks?");
    expect(request.input[1].content).toContain("XOM");
    expect(request.input[1].content).not.toContain("SPY");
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
    expect(result.missingInfo.join(" ")).toContain("price");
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
    expect(result.missingInfo).toHaveLength(3);
  });
  it("does not substitute the sector fund when company discovery fails", async () => {
    mock.holdings.mockRejectedValue(new Error("Unavailable"));
    const result = await researchMarket({
      sector: "energy",
      question: "Best stock to buy?",
      tickers: ["SPY"],
    });
    expect(result.candidates).toEqual([]);
    expect(result.status).toBe("limited");
    expect(result.missingInfo.join(" ")).toContain(
      "not a substitute stock idea",
    );
    expect(mock.quotes).toHaveBeenCalledWith(["XLE"], expect.any(Object));
  });
  it("answers a new-tech-stock question independently of SPY and BTC in a legacy portfolio default", async () => {
    mock.holdings.mockResolvedValue({
      topHoldings: {
        holdings: [
          { symbol: "MSFT", holdingName: "Microsoft", holdingPercent: 0.2 },
        ],
      },
    });
    mock.quotes.mockResolvedValue([
      {
        symbol: "MSFT",
        currency: "USD",
        regularMarketPrice: 400,
        regularMarketTime: new Date("2026-12-04T21:00:00Z"),
      },
      {
        symbol: "XLK",
        currency: "USD",
        regularMarketPrice: 150,
        regularMarketTime: new Date("2026-12-04T21:00:00Z"),
      },
    ]);
    mock.parse
      .mockResolvedValueOnce({
        status: "completed",
        output_parsed: { sector: "technology" },
      })
      .mockResolvedValueOnce({
        status: "completed",
        output_parsed: {
          summary: "Compare Microsoft growth with its operating costs.",
          sourceIndexes: [1],
          companies: [
            {
              ticker: "MSFT",
              reason:
                "The filing identifies operating cost risks to investigate.",
              risk: "Higher costs may weigh on results.",
              sourceIndexes: [1],
            },
          ],
          limitations: [],
        },
      });
    const question = "What new tech stock should I buy?";
    const result = await researchMarket({
      sector: "portfolio",
      question,
      tickers: ["SPY", "BTC"],
      goal: "discover",
    });
    expect(result.question).toBe(question);
    expect(result.sector).toBe("Technology");
    expect(result.kind).toBe("stock_discovery");
    expect(result.answer?.companies[0]?.ticker).toBe("MSFT");
    expect(mock.holdings).toHaveBeenCalledWith("XLK", {
      modules: ["topHoldings"],
    });
    expect(mock.search.mock.calls[0]?.[0].input[1].content).not.toMatch(
      /SPY|BTC|cash|allocation/,
    );
    expect(mock.parse.mock.calls[1]?.[0].input[1].content).not.toMatch(
      /SPY|BTC|cashCents|portfolioReview/,
    );
  });
});
