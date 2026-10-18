import "server-only";

import { desc, eq } from "drizzle-orm";

import { type Result } from "@/domain/result";
import type { PortfolioSnapshot } from "@/domain/types";
import { getDatabase } from "@/server/db/client";
import { portfolioSnapshots } from "@/server/db/schema";
import { snapTradeGet } from "@/server/snaptrade/client";
import {
  normalizeAccounts,
  normalizeSnapshot,
} from "@/server/snaptrade/normalizers";

export interface PortfolioData {
  accountId: string;
  accountName: string;
  snapshot: PortfolioSnapshot;
  unavailableAccounts: string[];
}

export async function fetchPortfolio(
  userId: string,
  options: { persist?: boolean } = {},
): Promise<Result<PortfolioData, string>> {
  const accountResponse = await snapTradeGet("/accounts");
  if (!accountResponse.ok) return accountResponse;
  const accounts = normalizeAccounts(accountResponse.value);
  if (!accounts.ok) return accounts;
  const account = accounts.value[0];
  if (!account) return { ok: false, error: "no_accounts" };

  const [balances, positions] = await Promise.all([
    snapTradeGet(`/accounts/${encodeURIComponent(account.id)}/balances`),
    snapTradeGet(`/accounts/${encodeURIComponent(account.id)}/positions/all`),
  ]);
  if (!balances.ok || !positions.ok) {
    const latest = await loadLatestSnapshot(userId);
    return latest
      ? {
          ok: true,
          value: {
            accountId: account.id,
            accountName: account.name,
            snapshot: latest,
            unavailableAccounts: [account.name],
          },
        }
      : { ok: false, error: "portfolio_unavailable" };
  }

  const snapshot = normalizeSnapshot(
    account,
    balances.value,
    positions.value,
    new Date(),
  );
  if (!snapshot.ok) return snapshot;

  if (options.persist !== false) {
    await getDatabase()
      .insert(portfolioSnapshots)
      .values({
        userId,
        accountRef: account.id,
        payload: snapshot.value,
        fetchedAt: new Date(snapshot.value.fetchedAt),
        sourceSyncedAt: snapshot.value.sourceSyncedAt
          ? new Date(snapshot.value.sourceSyncedAt)
          : null,
      });
  }

  return {
    ok: true,
    value: {
      accountId: account.id,
      accountName: account.name,
      snapshot: snapshot.value,
      unavailableAccounts: [],
    },
  };
}

async function loadLatestSnapshot(
  userId: string,
): Promise<PortfolioSnapshot | null> {
  const [latest] = await getDatabase()
    .select({ payload: portfolioSnapshots.payload })
    .from(portfolioSnapshots)
    .where(eq(portfolioSnapshots.userId, userId))
    .orderBy(desc(portfolioSnapshots.createdAt))
    .limit(1);
  return latest?.payload ?? null;
}
