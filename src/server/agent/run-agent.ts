import "server-only";

import { eq } from "drizzle-orm";

import { evaluatePolicy } from "@/domain/policy";
import { simulateTrade, summarizePortfolio } from "@/domain/portfolio";
import { type Result } from "@/domain/result";
import { getServerEnv } from "@/lib/env";
import { getDatabase } from "@/server/db/client";
import { getOrCreateActiveMandate } from "@/server/db/mandates";
import {
  agentState,
  auditEvents,
  decisions,
  portfolioSnapshots,
} from "@/server/db/schema";
import { blockedProposal } from "@/server/llm/fallback";
import { proposeTrade } from "@/server/llm/propose-trade";
import { fetchPortfolio } from "@/server/snaptrade/portfolio-service";

export type AgentRunError =
  | "agent_paused"
  | "mandate_missing"
  | "portfolio_unavailable"
  | "portfolio_incomplete"
  | "persistence_failed";

export async function runAgent(
  userId: string,
  request: {
    ticker?: string;
    quantity?: number;
    targetPrice?: number;
  } = {},
): Promise<Result<{ decisionId: string }, AgentRunError>> {
  const db = getDatabase();
  const [state] = await db
    .select({ paused: agentState.paused })
    .from(agentState)
    .where(eq(agentState.userId, userId))
    .limit(1);
  if (state?.paused) return { ok: false, error: "agent_paused" };

  const mandate = await getOrCreateActiveMandate(userId);

  const portfolio = await fetchPortfolio(userId, { persist: false });
  if (!portfolio.ok || portfolio.value.unavailableAccounts.length > 0) {
    return { ok: false, error: "portfolio_unavailable" };
  }
  const summary = summarizePortfolio(portfolio.value.snapshot);
  if (!summary || portfolio.value.snapshot.cashCents === null) {
    return { ok: false, error: "portfolio_incomplete" };
  }

  const holdings = portfolio.value.snapshot.positions.flatMap((position) => {
    if (position.priceCents === null) return [];
    const allocation = summary.allocations.find(
      (item) => item.ticker === position.ticker,
    );
    return [
      {
        ticker: position.ticker,
        quantity: position.quantity,
        priceCents: position.priceCents,
        weightBps: allocation?.weightBps ?? 0,
      },
    ];
  });
  const modelResult = await proposeTrade({
    holdings,
    cashCents: portfolio.value.snapshot.cashCents,
    mandate: mandate.config,
    ...(request.ticker ? { targetTicker: request.ticker } : {}),
    ...(request.quantity || request.targetPrice
      ? {
          requestedTrade: {
            ...(request.quantity ? { quantity: request.quantity } : {}),
            ...(request.targetPrice
              ? { targetPrice: request.targetPrice }
              : {}),
          },
        }
      : {}),
  });
  const proposal = modelResult.ok
    ? modelResult.value.proposal
    : blockedProposal(modelResult.error);
  const policy = evaluatePolicy({
    proposal,
    snapshot: portfolio.value.snapshot,
    mandate: mandate.config,
    now: new Date(),
    freshnessMinutes: getServerEnv().DATA_FRESHNESS_MAX_MINUTES,
  });
  const outcome = modelResult.ok ? policy.outcome : "blocked";
  const simulation = policy.trade
    ? simulateTrade(portfolio.value.snapshot, policy.trade)
    : null;
  const model = modelResult.ok
    ? modelResult.value.model
    : `${getServerEnv().OPENAI_MODEL} (${modelResult.error})`;

  try {
    const decisionId = await db.transaction(async (transaction) => {
      const [snapshot] = await transaction
        .insert(portfolioSnapshots)
        .values({
          userId,
          accountRef: portfolio.value.accountId,
          payload: portfolio.value.snapshot,
          fetchedAt: new Date(portfolio.value.snapshot.fetchedAt),
          sourceSyncedAt: portfolio.value.snapshot.sourceSyncedAt
            ? new Date(portfolio.value.snapshot.sourceSyncedAt)
            : null,
        })
        .returning({ id: portfolioSnapshots.id });
      if (!snapshot) throw new Error("Snapshot insert failed");

      const [decision] = await transaction
        .insert(decisions)
        .values({
          userId,
          snapshotId: snapshot.id,
          mandateVersionId: mandate.id,
          model,
          proposal,
          checks: policy.checks,
          outcome,
          simulation,
        })
        .returning({ id: decisions.id });
      if (!decision) throw new Error("Decision insert failed");

      await transaction.insert(auditEvents).values({
        userId,
        type: "agent_run_completed",
        metadata: { decisionId: decision.id, outcome },
      });
      return decision.id;
    });
    return { ok: true, value: { decisionId } };
  } catch {
    return { ok: false, error: "persistence_failed" };
  }
}
