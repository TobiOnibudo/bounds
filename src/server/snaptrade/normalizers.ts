import { z } from "zod";

import { dollarsToCents } from "@/domain/money";
import type { PortfolioSnapshot, Position } from "@/domain/types";
import { type Result } from "@/domain/result";

const AccountSchema = z.object({
  id: z.uuid(),
  kind: z.string().optional(),
  display_name: z.string().nullable().optional(),
  sync_status: z
    .object({
      positions: z.iso.datetime().nullable().optional(),
      balances: z.iso.datetime().nullable().optional(),
    })
    .optional(),
});

const AccountsSchema = z.union([
  z.array(AccountSchema),
  z.object({ results: z.array(AccountSchema) }),
]);

const BalanceSchema = z.object({
  currency: z.object({ code: z.string().length(3) }),
  cash: z.number().finite().nullable(),
});

const BalancesSchema = z.union([
  z.array(BalanceSchema),
  z.object({ results: z.array(BalanceSchema) }),
]);

const PositionSchema = z.object({
  instrument: z.object({
    id: z.uuid(),
    symbol: z.string().min(1),
    kind: z.string(),
  }),
  units: z.string().nullable(),
  price: z.string().nullable(),
  currency: z.string().nullable(),
  cash_equivalent: z.boolean().optional().default(false),
});

const PositionsSchema = z.object({
  results: z.array(PositionSchema),
  data_freshness: z.object({ as_of: z.iso.datetime() }),
});

export interface NormalizedAccount {
  id: string;
  name: string;
  sourceSyncedAt: string | null;
}

export function normalizeAccounts(
  input: unknown,
): Result<NormalizedAccount[], "invalid_response"> {
  const parsed = AccountsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_response" };
  const accounts = Array.isArray(parsed.data)
    ? parsed.data
    : parsed.data.results;
  return {
    ok: true,
    value: accounts.map((account) => ({
      id: account.id,
      name: account.display_name ?? "Brokerage account",
      sourceSyncedAt:
        account.sync_status?.positions ?? account.sync_status?.balances ?? null,
    })),
  };
}

export function normalizeSnapshot(
  account: NormalizedAccount,
  balancesInput: unknown,
  positionsInput: unknown,
  fetchedAt: Date,
): Result<PortfolioSnapshot, "invalid_response" | "unsupported_currency"> {
  const balances = BalancesSchema.safeParse(balancesInput);
  const positions = PositionsSchema.safeParse(positionsInput);
  if (!balances.success || !positions.success) {
    return { ok: false, error: "invalid_response" };
  }

  const balanceRows = Array.isArray(balances.data)
    ? balances.data
    : balances.data.results;
  const usdBalances = balanceRows.filter(
    (balance) => balance.currency.code === "USD",
  );
  if (usdBalances.length === 0) {
    return { ok: false, error: "unsupported_currency" };
  }

  const cashCents = usdBalances.some((balance) => balance.cash === null)
    ? null
    : usdBalances.reduce(
        (sum, balance) => sum + dollarsToCents(balance.cash ?? 0),
        0,
      );
  const normalizedPositions: Position[] = positions.data.results
    .filter((position) => !position.cash_equivalent)
    .map((position) => ({
      ticker: position.instrument.symbol.toUpperCase(),
      quantity: position.units ?? "0",
      priceCents:
        position.price === null || position.currency !== "USD"
          ? null
          : dollarsToCents(position.price),
    }));

  return {
    ok: true,
    value: {
      fetchedAt: fetchedAt.toISOString(),
      sourceSyncedAt:
        positions.data.data_freshness.as_of ?? account.sourceSyncedAt,
      cashCents,
      positions: normalizedPositions,
    },
  };
}
