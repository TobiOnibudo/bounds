import { describe, expect, it } from "vitest";
import { decisionPresentation } from "@/domain/decision-presentation";

describe("decision presentation", () => {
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
