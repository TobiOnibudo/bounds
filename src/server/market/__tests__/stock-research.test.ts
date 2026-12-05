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

const symbols = ["MSFT", "ORCL", "ADBE", "CRM", "DOCN", "GTLB", "ESTC", "NET"];
type SearchRequest = { input: [{ content: string }, { content: string }] };
function requestData(request: SearchRequest) {
  const text = request.input[1].content;
  return {
    angle: text.match(/Research angle: (.+)/)?.[1],
    symbols: (text.match(/Company symbols: (.+)/)?.[1] ?? "").startsWith(
      "Discover companies",
    )
      ? []
      : (text.match(/Company symbols: (.+)/)?.[1] ?? "")
          .split(", ")
          .filter(Boolean),
  };
}
type ParseRequest = SearchRequest & { text: { format: { name: string } } };
function citedResponse(tickers: string[]) {
  let text = "";
  const annotations = tickers.map((ticker) => {
    text += `${ticker} (${ticker}) reports business growth and rising operating costs. Compare its valuation with competitors.`;
    const start_index = text.length;
    text += "[source]";
    const end_index = text.length;
    text += "\n\n";
    return {
      type: "url_citation",
      start_index,
      end_index,
      title: `${ticker} company filing`,
      url: `https://${ticker.toLowerCase()}.example.com/filing`,
    };
  });
  return {
    status: "completed",
    output: [
      { type: "web_search_call", status: "completed" },
      {
        type: "message",
        content: [{ type: "output_text", text, annotations }],
      },
    ],
  };
}
function search(request: SearchRequest) {
  const input = requestData(request);
  return citedResponse(
    input.angle === "established"
      ? symbols.slice(0, 4)
      : input.angle === "alternatives"
        ? symbols.slice(4)
        : input.symbols,
  );
}
function parse(request: ParseRequest) {
  if (request.text.format.name === "stock_research_sector")
    return { status: "completed", output_parsed: { sector: "technology" } };
  if (request.text.format.name === "discovered_companies")
    return {
      status: "completed",
      output_parsed: {
        profitabilityRequired: true,
        sizePreference: "any",
        companies: symbols.map((ticker, index) => ({
          ticker,
          name: `${ticker} company`,
          sourceIndexes: [index],
        })),
      },
    };
  const input = JSON.parse(request.input[1].content) as {
    candidates: Array<{ ticker: string }>;
    findings: Array<{ text: string }>;
  };
  const chosen =
    input.candidates.find((item) => item.ticker === "DOCN") ??
    input.candidates[0];
  if (!chosen) throw new Error("Test answer requires a candidate");
  const index = input.findings.findIndex((item) =>
    item.text.startsWith(`${chosen.ticker} (`),
  );
  return {
    status: "completed",
    output_parsed: {
      summary:
        "Compare the growth case and costs before choosing a company to investigate.",
      sourceIndexes: [index],
      companies: [
        {
          ticker: chosen.ticker,
          reason:
            "The company reports growth; investigate whether valuation reflects the opportunity.",
          risk: "Rising operating costs could weaken the case.",
          sourceIndexes: [index],
        },
      ],
      limitations: ["This bounded search does not cover every listed company."],
    },
  };
}
const input = {
  sector: "technology" as const,
  question:
    "Find smaller profitable technology companies, not just the biggest stocks.",
  tickers: ["SPY", "BTC"],
  goal: "discover" as const,
};
const listings = () =>
  symbols.map((symbol) => ({
    symbol,
    longName: `${symbol} verified name`,
    quoteType: "EQUITY",
    exchange: "NYQ",
    currency: "USD",
    regularMarketPrice: 40,
    epsTrailingTwelveMonths: 2,
    regularMarketTime: new Date("2026-12-05T20:00:00Z"),
  }));

describe("question-driven stock discovery", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mock.search.mockImplementation(search);
    mock.parse.mockImplementation(parse);
    mock.quotes.mockResolvedValue(listings());
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  it("discovers and compares eight sourced companies without fund weights or account positions", async () => {
    const result = await researchMarket(input);
    expect(result.status).toBe("available");
    expect(result.question).toBe(input.question);
    expect(result.candidates?.map((item) => item.ticker)).toEqual(symbols);
    expect(result.prices).toHaveLength(8);
    expect(result.answer?.companies[0]).toMatchObject({
      ticker: "DOCN",
      name: "DOCN verified name",
    });
    expect(mock.holdings).not.toHaveBeenCalled();
    const requests = mock.search.mock.calls.map(([request]) =>
      requestData(request),
    );
    expect(requests.map((request) => request.angle)).toEqual([
      "established",
      "alternatives",
      "comparison",
      "comparison",
      "comparison",
      "comparison",
    ]);
    expect(
      requests.slice(0, 2).every((request) => request.symbols.length === 0),
    ).toBe(true);
    expect(requests.slice(2).flatMap((request) => request.symbols)).toEqual(
      symbols,
    );
    for (const [request] of [
      ...mock.search.mock.calls,
      ...mock.parse.mock.calls,
    ]) {
      expect(request.input[1].content).not.toMatch(
        /SPY|BTC|cashCents|portfolioReview|XLK/,
      );
      expect(request.store).toBe(false);
    }
  });
  it("honors a technology question under the legacy portfolio default", async () => {
    const result = await researchMarket({
      ...input,
      sector: "portfolio",
      question: "Which new tech stocks should I investigate?",
    });
    expect(result.sector).toBe("Technology");
    expect(result.kind).toBe("stock_discovery");
    expect(mock.holdings).not.toHaveBeenCalled();
  });
  it("excludes funds, crypto, OTC listings and non-USD shares before comparison", async () => {
    const quotes = listings().map((quote, index) => ({
      ...quote,
      quoteType:
        index === 0 ? "ETF" : index === 1 ? "CRYPTOCURRENCY" : quote.quoteType,
      exchange: index === 2 ? "PNK" : quote.exchange,
      currency: index === 3 ? "CAD" : quote.currency,
    }));
    mock.quotes.mockResolvedValue(quotes);
    const result = await researchMarket(input);
    expect(result.candidates?.map((item) => item.ticker)).toEqual(
      symbols.slice(4),
    );
    expect(result.status).toBe("limited");
    const comparison = mock.search.mock.calls
      .map(([request]) => requestData(request))
      .find((request) => request.angle === "comparison");
    expect(comparison?.symbols).toEqual(symbols.slice(4, 6));
    expect(result.missingInfo.join(" ")).toContain("excluded");
  });
  it("retains verified company research when a listing has no current price", async () => {
    mock.quotes.mockResolvedValue(
      listings().map((quote) => ({ ...quote, regularMarketPrice: undefined })),
    );
    const result = await researchMarket(input);
    expect(result.candidates).toHaveLength(8);
    expect(result.prices).toEqual([]);
    expect(result.answer?.companies[0]?.ticker).toBe("DOCN");
    expect(result.status).toBe("limited");
  });
  it("keeps a working search angle when the other source fails", async () => {
    mock.search.mockImplementation((request: SearchRequest) => {
      if (requestData(request).angle === "alternatives")
        throw new Error("Unavailable");
      return search(request);
    });
    const result = await researchMarket(input);
    expect(result.candidates?.map((item) => item.ticker)).toEqual(
      symbols.slice(0, 4),
    );
    expect(result.answer?.companies).toHaveLength(1);
    expect(result.status).toBe("limited");
    expect(result.missingInfo.join(" ")).toContain("fewer alternatives");
  });
  it("enforces requested profitability and company size using reported financial data", async () => {
    mock.parse.mockImplementation((request: ParseRequest) => {
      const result = parse(request);
      return request.text.format.name === "discovered_companies"
        ? {
            ...result,
            output_parsed: {
              ...result.output_parsed,
              profitabilityRequired: true,
              sizePreference: "mid",
            },
          }
        : result;
    });
    mock.quotes.mockResolvedValue(
      listings().map((quote, index) => ({
        ...quote,
        marketCap:
          index === 0
            ? 20_000_000_000
            : index === 1
              ? 500_000_000
              : 5_000_000_000,
        epsTrailingTwelveMonths: index === 2 ? -1 : index === 3 ? undefined : 2,
      })),
    );
    const result = await researchMarket({
      ...input,
      question: "Find profitable mid-sized software companies.",
    });
    expect(result.candidates?.map((item) => item.ticker)).toEqual(
      symbols.slice(4),
    );
    expect(result.answer?.limitations.join(" ")).toContain(
      "earnings per share",
    );
    expect(result.answer?.limitations.join(" ")).toContain(
      "$2 billion to $10 billion",
    );
    expect(result.status).toBe("available");
  });
  it("does not impose profitability or size requirements on an unrestricted growth question", async () => {
    mock.parse.mockImplementation((request: ParseRequest) => {
      const result = parse(request);
      return request.text.format.name === "discovered_companies"
        ? {
            ...result,
            output_parsed: {
              ...result.output_parsed,
              profitabilityRequired: false,
              sizePreference: "small_mid",
            },
          }
        : result;
    });
    mock.quotes.mockResolvedValue(
      listings().map((quote) => ({ ...quote, epsTrailingTwelveMonths: -1 })),
    );
    const result = await researchMarket({
      ...input,
      question: "Which tech companies have growth potential?",
    });
    expect(result.candidates).toHaveLength(8);
  });
  it("rejects uncited search output rather than accepting unsupported discovery", async () => {
    mock.search.mockResolvedValue({
      status: "completed",
      output: [
        { type: "web_search_call", status: "completed" },
        {
          type: "message",
          content: [
            {
              type: "output_text",
              text: "MSFT is worth investigating.",
              annotations: [],
            },
          ],
        },
      ],
    });
    const result = await researchMarket(input);
    expect(result.status).toBe("unavailable");
    expect(result.candidates).toEqual([]);
    expect(mock.parse).not.toHaveBeenCalled();
  });
  it("does not turn discovery mentions into company recommendations when closer research fails", async () => {
    mock.search.mockImplementation((request: SearchRequest) => {
      if (requestData(request).angle === "comparison")
        throw new Error("Unavailable");
      return search(request);
    });
    const result = await researchMarket(input);
    expect(result.candidates).toHaveLength(8);
    expect(result.findings.length).toBeGreaterThan(0);
    expect(result.answer).toBeUndefined();
    expect(
      mock.parse.mock.calls.some(
        ([request]) => request.text.format.name === "stock_research_answer",
      ),
    ).toBe(false);
    expect(result.status).toBe("limited");
  });
  it("keeps public findings without substituting holdings when listing verification fails", async () => {
    mock.quotes.mockRejectedValue(new Error("Unavailable"));
    const result = await researchMarket(input);
    expect(result.candidates).toEqual([]);
    expect(result.answer).toBeUndefined();
    expect(result.findings.length).toBeGreaterThan(0);
    expect(mock.holdings).not.toHaveBeenCalled();
    expect(mock.search).toHaveBeenCalledTimes(2);
  });
  it("resolves sources from actual cited mentions and rejects invented tickers and duplicates", async () => {
    mock.parse.mockResolvedValue({
      status: "completed",
      output_parsed: {
        profitabilityRequired: true,
        sizePreference: "any",
        companies: [
          { ticker: "MADEUP", name: "Invented", sourceIndexes: [0] },
          { ticker: "DOCN", name: "DigitalOcean" },
          { ticker: "msft", name: "Microsoft", sourceIndexes: [0] },
          { ticker: "MSFT", name: "Duplicate", sourceIndexes: [0] },
          { ticker: "NET", name: "Cloudflare" },
        ],
      },
    });
    const result = await researchMarket(input);
    expect(result.candidates?.map((item) => item.ticker)).toEqual([
      "DOCN",
      "MSFT",
      "NET",
    ]);
    expect(result.candidates?.[0]?.source.url).toBe(
      "https://docn.example.com/filing",
    );
  });
  it("returns an honest unavailable result when both public searches fail", async () => {
    mock.search.mockRejectedValue(new Error("Unavailable"));
    const result = await researchMarket(input);
    expect(result.status).toBe("unavailable");
    expect(result.candidates).toEqual([]);
    expect(result.answer).toBeUndefined();
    expect(mock.quotes).not.toHaveBeenCalled();
    expect(mock.parse).not.toHaveBeenCalled();
  });
});
