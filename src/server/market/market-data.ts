import "server-only";
import YahooFinance from "yahoo-finance2";
import { dollarsToCents } from "@/domain/money";

const yahoo = new YahooFinance({
  suppressNotices: ["yahooSurvey"],
  versionCheck: false,
  fetch: (input, options) =>
    fetch(input, { ...options, signal: AbortSignal.timeout(8_000) }),
});

export async function lookupMarketData(symbols: string[]) {
  const result = await yahoo.quote(symbols, {
    fields: [
      "symbol",
      "currency",
      "quoteType",
      "exchange",
      "longName",
      "shortName",
      "regularMarketPrice",
      "regularMarketTime",
      "trailingPE",
      "epsTrailingTwelveMonths",
      "marketCap",
      "fiftyTwoWeekLow",
      "fiftyTwoWeekHigh",
    ],
  });
  const observations = result.flatMap((quote) => {
    if (
      quote.currency !== "USD" ||
      typeof quote.regularMarketPrice !== "number" ||
      quote.regularMarketPrice <= 0 ||
      !quote.regularMarketTime
    )
      return [];
    const source = {
      title: `${quote.symbol} price and company data · Yahoo Finance`,
      url: `https://finance.yahoo.com/quote/${encodeURIComponent(quote.symbol)}/`,
    };
    const facts = [
      `${quote.symbol}: last reported price $${quote.regularMarketPrice.toFixed(2)} USD, as of ${quote.regularMarketTime.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC. Prices may be delayed.`,
    ];
    if (typeof quote.trailingPE === "number")
      facts.push(
        `Price-to-earnings ratio (a basic valuation measure): ${quote.trailingPE.toFixed(2)}.`,
      );
    if (typeof quote.epsTrailingTwelveMonths === "number")
      facts.push(
        `Reported earnings per share over the last twelve months: $${quote.epsTrailingTwelveMonths.toFixed(2)}.`,
      );
    if (typeof quote.marketCap === "number")
      facts.push(
        `Reported market value of the company: $${Math.round(quote.marketCap).toLocaleString("en-US")} USD.`,
      );
    if (
      typeof quote.fiftyTwoWeekLow === "number" &&
      typeof quote.fiftyTwoWeekHigh === "number"
    )
      facts.push(
        `52-week price range: $${quote.fiftyTwoWeekLow.toFixed(2)} to $${quote.fiftyTwoWeekHigh.toFixed(2)}.`,
      );
    return [
      {
        quoteType: quote.quoteType,
        price: {
          ticker: quote.symbol,
          priceCents: dollarsToCents(quote.regularMarketPrice),
          currency: "USD" as const,
          asOf: quote.regularMarketTime.toISOString(),
        },
        finding: { text: facts.join(" "), source },
      },
    ];
  });
  return {
    observations,
    listings: result
      .filter(
        (quote) =>
          quote.quoteType === "EQUITY" &&
          quote.currency === "USD" &&
          ["NMS", "NGM", "NCM", "NYQ", "ASE", "PCX", "BTS"].includes(
            quote.exchange,
          ),
      )
      .map((quote) => ({
        ticker: quote.symbol,
        name: (quote.longName || quote.shortName || quote.symbol).slice(0, 200),
        earningsPerShare: quote.epsTrailingTwelveMonths,
        marketCap: quote.marketCap,
      })),
  };
}
