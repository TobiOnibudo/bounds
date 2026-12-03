import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Proposal } from "@/domain/decision";
vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({ parse: vi.fn() }));
vi.mock("openai", () => ({
  default: class {
    static APIError = class extends Error {};
    responses = { parse: mock.parse };
  },
}));
vi.mock("@/lib/env", () => ({
  getServerEnv: () => ({
    OPENAI_API_KEY: "test-key",
    OPENAI_MODEL: "test-model",
  }),
}));
import { proposeTrade, type ProposalInput } from "@/server/llm/propose-trade";

const input: ProposalInput = {
  holdings: [],
  cashCents: 100000,
  mandate: {
    maxPositionPct: 25,
    minCashReservePct: 10,
    maxOrderNotionalCents: 100000,
    excludedTickers: [],
    allowedActions: ["buy", "sell"],
  },
  portfolioReview: null,
};
const proposal: Proposal = {
  action: "hold",
  ticker: null,
  suggestedNotional: null,
  rationale: "No supported conclusion.",
  evidenceFor: [],
  evidenceAgainst: [],
  missingInfo: [],
  uncertainty: "Research is incomplete.",
  alternativesConsidered: ["Do nothing"],
};
const response = (value = proposal) => ({
  status: "completed",
  model: "test-model",
  output: [],
  output_parsed: value,
});
describe("portfolio suggestions", () => {
  beforeEach(() => vi.resetAllMocks());
  it("does not present an unsupported hold as a recommendation", async () => {
    mock.parse.mockResolvedValue(response());
    const result = await proposeTrade(input);
    expect(result.ok && result.value.proposal.action).toBe("none");
  });
  it("preserves a hold backed by supplied facts", async () => {
    mock.parse.mockResolvedValue(
      response({
        ...proposal,
        evidenceFor: ["Cash is above the required reserve."],
      }),
    );
    const result = await proposeTrade(input);
    expect(result.ok && result.value.proposal.action).toBe("hold");
  });
  it("passes dated research and the user's question to the suggestion step", async () => {
    mock.parse.mockResolvedValue(response());
    const research = {
      sector: "Energy",
      question: "Demand risks?",
      checkedAt: "2026-12-02T12:00:00Z",
      status: "available" as const,
      findings: [
        {
          text: "A filing reports higher costs.",
          source: {
            title: "Company filing",
            url: "https://example.com/filing",
          },
        },
      ],
      prices: [],
      missingInfo: [],
    };
    await proposeTrade({ ...input, research });
    expect(mock.parse.mock.calls[0]?.[0].input[1].content).toContain(
      "Demand risks?",
    );
    expect(mock.parse.mock.calls[0]?.[0].input[1].content).toContain(
      "https://example.com/filing",
    );
  });
  it("does not invent an idea when the service fails", async () => {
    mock.parse.mockRejectedValue(new Error("Unavailable"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await proposeTrade(input)).toEqual({
      ok: false,
      error: "model_unavailable",
    });
    expect(mock.parse).toHaveBeenCalledTimes(2);
  });
});
