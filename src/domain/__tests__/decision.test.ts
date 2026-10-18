import { describe, expect, it } from "vitest";

import { ProposalSchema } from "@/domain/decision";

const validProposal = {
  action: "buy",
  ticker: "AAPL",
  suggestedNotional: 500,
  rationale: "The position remains within the mandate.",
  evidenceFor: ["AAPL is already present in the supplied snapshot."],
  evidenceAgainst: ["No external research data was supplied."],
  uncertainty: "Only the current portfolio snapshot is known.",
  missingInfo: ["Future price movement"],
  alternativesConsidered: ["Do nothing"],
};

describe("proposal schema", () => {
  it("accepts a complete structured proposal", () => {
    expect(ProposalSchema.parse(validProposal).action).toBe("buy");
  });

  it("rejects malformed trade proposals", () => {
    expect(
      ProposalSchema.safeParse({ ...validProposal, ticker: null }).success,
    ).toBe(false);
    expect(
      ProposalSchema.safeParse({ ...validProposal, suggestedNotional: -1 })
        .success,
    ).toBe(false);
  });

  it("rejects hostile oversized text and arrays", () => {
    expect(
      ProposalSchema.safeParse({
        ...validProposal,
        rationale: "x".repeat(1501),
        evidenceFor: Array.from({ length: 6 }, () => "claim"),
      }).success,
    ).toBe(false);
  });
});
