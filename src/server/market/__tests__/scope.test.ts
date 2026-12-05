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
import { resolveStockSector } from "@/server/market/scope";
describe("stock research scope", () => {
  beforeEach(() => vi.resetAllMocks());
  it("uses a technology question to resolve a legacy default portfolio scope", async () => {
    mock.parse.mockResolvedValue({
      status: "completed",
      output_parsed: { sector: "technology" },
    });
    expect(
      await resolveStockSector(
        "portfolio",
        "What new tech stock should I buy?",
      ),
    ).toBe("technology");
    expect(mock.parse.mock.calls[0]?.[0].input[1].content).toBe(
      "What new tech stock should I buy?",
    );
  });
  it("preserves an explicitly selected sector without guessing", async () => {
    expect(
      await resolveStockSector(
        "energy",
        "Which companies should I investigate?",
      ),
    ).toBe("energy");
    expect(mock.parse).not.toHaveBeenCalled();
  });
  it("uses broad stock discovery rather than a portfolio review when interpretation fails", async () => {
    mock.parse.mockRejectedValue(new Error("Unavailable"));
    expect(await resolveStockSector("market", "Which new stock?")).toBe(
      "market",
    );
    expect(await resolveStockSector("market", "")).toBe("market");
  });
});
