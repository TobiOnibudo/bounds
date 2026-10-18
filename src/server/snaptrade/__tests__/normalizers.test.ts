import { describe, expect, it } from "vitest";

import {
  normalizeAccounts,
  normalizeSnapshot,
} from "@/server/snaptrade/normalizers";

const account = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Individual",
  sourceSyncedAt: null,
};

describe("SnapTrade normalizers", () => {
  it("normalizes account result envelopes", () => {
    const result = normalizeAccounts({
      results: [
        {
          id: account.id,
          display_name: account.name,
          sync_status: { positions: "2026-10-17T12:00:00.000Z" },
        },
      ],
    });
    expect(result.ok && result.value[0]?.name).toBe("Individual");
  });

  it("normalizes USD balances, fractional positions, and freshness", () => {
    const result = normalizeSnapshot(
      account,
      [{ currency: { code: "USD" }, cash: 120.55 }],
      {
        results: [
          {
            instrument: {
              id: "00000000-0000-4000-8000-000000000002",
              symbol: "aapl",
              kind: "stock",
            },
            units: "1.25",
            price: "200.10",
            currency: "USD",
            cash_equivalent: false,
          },
        ],
        data_freshness: { as_of: "2026-10-17T12:00:00.000Z" },
      },
      new Date("2026-10-17T12:01:00.000Z"),
    );

    expect(result).toMatchObject({
      ok: true,
      value: {
        cashCents: 12_055,
        positions: [{ ticker: "AAPL", priceCents: 20_010 }],
      },
    });
  });

  it("preserves missing values instead of presenting them as zero", () => {
    const result = normalizeSnapshot(
      account,
      [{ currency: { code: "USD" }, cash: null }],
      {
        results: [
          {
            instrument: {
              id: "00000000-0000-4000-8000-000000000002",
              symbol: "AAPL",
              kind: "stock",
            },
            units: "1",
            price: null,
            currency: "USD",
          },
        ],
        data_freshness: { as_of: "2026-10-17T12:00:00.000Z" },
      },
      new Date(),
    );

    expect(result).toMatchObject({
      ok: true,
      value: { cashCents: null, positions: [{ priceCents: null }] },
    });
  });

  it("rejects malformed provider payloads", () => {
    expect(normalizeAccounts({ results: [{ id: "not-a-uuid" }] })).toEqual({
      ok: false,
      error: "invalid_response",
    });
  });
});
