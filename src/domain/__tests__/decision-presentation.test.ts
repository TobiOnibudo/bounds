import { describe, expect, it } from "vitest";
import { decisionPresentation } from "@/domain/decision-presentation";

describe("decision presentation", () => {
  it("presents a stock discovery answer independently of no-trade portfolio checks", () => {
    const result = decisionPresentation(
      {
        action: "none",
        evidenceFor: [],
        missingInfo: [],
        rationale: "SPY and BTC dominate the account.",
        research: {
          kind: "stock_discovery",
          answer: {
            summary:
              "Investigate semiconductor suppliers and compare their customer concentration.",
            sources: [],
            companies: [],
            limitations: [],
          },
        },
      },
      "blocked",
    );
    expect(result).toMatchObject({
      tone: "research",
      label: "Research ready",
      detail:
        "Investigate semiconductor suppliers and compare their customer concentration.",
    });
    expect(result.detail).not.toContain("SPY");
  });
  it("shows the actual missing input before the rationale for a no-trade result", () => {
    const result = decisionPresentation(
      {
        action: "none",
        evidenceFor: [],
        missingInfo: [
          "A current USD price is needed to compare this idea with your rules.",
        ],
        rationale: "The sector research suggests investigating the company.",
      },
      "blocked",
    );
    expect(result.detail).toBe(
      "A current USD price is needed to compare this idea with your rules.",
    );
    expect(result.label).toBe("More information needed");
  });
  it("uses the actual rationale instead of a legacy internal error code", () => {
    expect(
      decisionPresentation(
        {
          action: "none",
          evidenceFor: [],
          missingInfo: ["model_unavailable"],
          rationale:
            "Company research could not be retrieved. Try again shortly.",
        },
        "blocked",
      ).detail,
    ).toBe("Company research could not be retrieved. Try again shortly.");
    expect(
      decisionPresentation(
        { action: "hold", evidenceFor: [], missingInfo: [] },
        "allowed",
      ).detail,
    ).toContain("not a recommendation to hold");
  });
  it.each(["allowed", "blocked", "escalate"] as const)(
    "labels a dated research estimate as an idea even when outcome is %s",
    (outcome) => {
      const result = decisionPresentation(
        {
          action: "buy",
          evidenceFor: ["A dated filing reports growing demand."],
          missingInfo: [],
          researchEstimate: {
            priceAsOf: "2026-12-02T21:00:00Z",
            notice: "Reported prices may be delayed.",
          },
        },
        outcome,
      );
      expect(result).toMatchObject({
        tone: "escalate",
        label: "Research idea",
      });
      expect(result.detail).toContain(
        "Update the price before checking this trade.",
      );
      expect(result.detail).toContain("2026-12-02 21:00 UTC");
    },
  );
  it("keeps no-trade classification even if an old record contains estimate metadata", () => {
    expect(
      decisionPresentation(
        {
          action: "hold",
          evidenceFor: [],
          missingInfo: [],
          researchEstimate: {
            priceAsOf: "2026-12-02T21:00:00Z",
            notice: "Reported price.",
          },
        },
        "allowed",
      ).label,
    ).toBe("More information needed");
  });
  it("distinguishes missing evidence from a supported hold for existing records", () => {
    const proposal = {
      action: "hold" as const,
      evidenceFor: [],
      missingInfo: ["Company research"],
    };
    expect(decisionPresentation(proposal, "allowed").label).toBe(
      "More information needed",
    );
    expect(
      decisionPresentation({ ...proposal, missingInfo: [] }, "allowed").label,
    ).toBe("More information needed");
    expect(
      decisionPresentation(
        {
          ...proposal,
          evidenceFor: ["Cash and concentration meet all active limits."],
        },
        "allowed",
      ).label,
    ).toBe("No change suggested");
  });
  it("never labels a failed model run as an accepted trade", () => {
    expect(
      decisionPresentation(
        { action: "none", evidenceFor: [], missingInfo: ["model_unavailable"] },
        "blocked",
      ).label,
    ).toBe("More information needed");
  });
  it.each(["buy", "sell"] as const)(
    "keeps the policy verdict for a %s",
    (action) => {
      const proposal = { action, evidenceFor: [], missingInfo: [] };
      expect(decisionPresentation(proposal, "allowed").label).toBe(
        "Fits your rules",
      );
      expect(decisionPresentation(proposal, "blocked").label).toBe(
        "Outside your rules",
      );
    },
  );
});
