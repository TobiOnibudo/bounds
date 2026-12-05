import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({ parse: vi.fn() }));
vi.mock("openai", () => ({
  default: class {
    responses = { parse: mock.parse };
  },
}));
vi.mock("@/lib/env", () => ({
  getServerEnv: () => ({
    OPENAI_API_KEY: "test-key",
    OPENAI_MODEL: "test-model",
  }),
}));
import { answerStockQuestion } from "@/server/market/answer";

const source = { title: "Company filing", url: "https://example.com/filing" };
const input = {
  sector: "Technology",
  question: "Which new tech stock should I investigate?",
  candidates: [{ ticker: "MSFT", name: "Microsoft", source }],
  findings: [
    { text: "Microsoft reports growth and rising investment costs.", source },
  ],
};
const answer = {
  summary:
    "Investigate Microsoft and compare its growth with its investment costs.",
  sourceIndexes: [0],
  companies: [
    {
      ticker: "MSFT",
      reason: "The filing reports growth.",
      risk: "Investment costs are rising.",
      sourceIndexes: [0],
    },
  ],
  limitations: ["A limited shortlist was compared."],
};
describe("independent stock research answers", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mock.parse.mockResolvedValue({
      status: "completed",
      output_parsed: answer,
    });
  });
  it("answers the stock question using public company facts and validated sources", async () => {
    const result = await answerStockQuestion(input);
    expect(result?.companies[0]).toMatchObject({
      ticker: "MSFT",
      name: "Microsoft",
      sources: [source],
    });
    const request = mock.parse.mock.calls[0]?.[0];
    expect(JSON.parse(request.input[1].content)).toEqual({
      ...input,
      findings: input.findings.map((finding, index) => ({ index, ...finding })),
    });
    expect(request.store).toBe(false);
    expect(request.input[1].content).not.toMatch(
      /SPY|BTC|cashCents|holdings|portfolioReview/,
    );
  });
  it("never substitutes an unrelated existing holding for a researched company", async () => {
    mock.parse.mockResolvedValue({
      status: "completed",
      output_parsed: {
        ...answer,
        companies: [{ ...answer.companies[0], ticker: "SPY" }],
      },
    });
    expect((await answerStockQuestion(input))?.companies).toEqual([]);
  });
  it("rejects an answer with no resolvable supporting citation", async () => {
    mock.parse.mockResolvedValue({
      status: "completed",
      output_parsed: { ...answer, sourceIndexes: [29] },
    });
    expect(await answerStockQuestion(input)).toBeUndefined();
  });
  it("does not invent research when sources are unavailable", async () => {
    expect(
      await answerStockQuestion({ ...input, findings: [] }),
    ).toBeUndefined();
    expect(mock.parse).not.toHaveBeenCalled();
  });
  it("rejects a company cited only to an early discovery mention or a price quote", async () => {
    mock.parse.mockResolvedValue({
      status: "completed",
      output_parsed: {
        ...answer,
        sourceIndexes: [0],
        companies: [{ ...answer.companies[0], sourceIndexes: [1] }],
      },
    });
    const result = await answerStockQuestion({
      ...input,
      comparisonFindingCount: 1,
      findings: [
        ...input.findings,
        { text: "MSFT last reported price: $100.", source },
      ],
    });
    expect(result?.companies).toEqual([]);
  });
  it("rejects a citation from a different company's closer investigation", async () => {
    const result = await answerStockQuestion({
      ...input,
      comparisonFindingCount: 1,
      findings: [{ text: "ORCL reports higher costs.", source }],
    });
    expect(result?.companies).toEqual([]);
  });
});
