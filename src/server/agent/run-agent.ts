import "server-only";

import { eq } from "drizzle-orm";

import { evaluatePolicy } from "@/domain/policy";
import type { Proposal } from "@/domain/decision";
import { portfolioObservations } from "@/domain/portfolio-observations";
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
import { researchMarket } from "@/server/market/research";
import type { ResearchSector } from "@/lib/research-sectors";
import { dollarsToCents } from "@/domain/money";
import { suggestionConstraints } from "@/domain/suggestion-constraints";
import { assessResearchPrice } from "@/domain/research-prices";
import {
  stockResearchProposal,
  stockResearchFit,
} from "@/domain/stock-discovery";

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
    action?: "buy" | "sell";
    quantity?: number;
    targetPrice?: number;
    researchSector?: ResearchSector;
    researchQuestion?: string;
    researchGoal?: "discover" | "portfolio_review";
  } = {},
): Promise<
  Result<
    {
      decisionId: string;
      outcome: "allowed" | "blocked" | "escalate";
      proposal: Proposal;
      checks: ReturnType<typeof evaluatePolicy>["checks"];
    },
    AgentRunError
  >
> {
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
  const directProposal: Proposal | null =
    request.ticker && request.action && request.quantity && request.targetPrice
      ? {
          action: request.action,
          ticker: request.ticker,
          suggestedNotional: request.quantity * request.targetPrice,
          rationale: `You asked Bounds to check ${request.action === "buy" ? "buying" : "selling"} ${request.quantity} shares of ${request.ticker} at $${request.targetPrice} per share.`,
          evidenceFor: [
            "Submitted directly by the user to check against your rules.",
          ],
          evidenceAgainst: [],
          uncertainty: "Execution price may differ from the entered price.",
          missingInfo: [],
          alternativesConsidered: ["Do nothing"],
        }
      : null;
  const discovery =
    !directProposal && request.researchGoal !== "portfolio_review";
  const marketResearch = directProposal
    ? undefined
    : await researchMarket({
        sector: request.researchSector ?? "portfolio",
        question: request.researchQuestion ?? "",
        tickers: discovery ? [] : holdings.map((item) => item.ticker),
        goal: discovery ? "discover" : "portfolio_review",
      });
  const research =
    marketResearch && discovery
      ? {
          ...marketResearch,
          portfolioFit: stockResearchFit({
            research: marketResearch,
            snapshot: portfolio.value.snapshot,
            mandate: mandate.config,
            now: new Date(),
            freshnessMinutes: getServerEnv().DATA_FRESHNESS_MAX_MINUTES,
          }),
        }
      : marketResearch;
  const constraints =
    research && !discovery
      ? suggestionConstraints({
          sectorSelected:
            (request.researchSector ?? "portfolio") !== "portfolio",
          research,
          snapshot: portfolio.value.snapshot,
          mandate: mandate.config,
          now: new Date(),
          freshnessMinutes: getServerEnv().DATA_FRESHNESS_MAX_MINUTES,
        })
      : undefined;
  const modelResult =
    directProposal || discovery || !research || !constraints
      ? null
      : await proposeTrade({
          holdings,
          cashCents: portfolio.value.snapshot.cashCents,
          mandate: mandate.config,
          portfolioReview: portfolioObservations(
            portfolio.value.snapshot,
            mandate.config,
          ),
          research,
          constraints,
        });
  const baseProposal =
    directProposal ??
    (discovery && research
      ? stockResearchProposal(research)
      : modelResult?.ok
        ? modelResult.value.proposal
        : blockedProposal(modelResult?.error ?? "model_unavailable"));
  const researchPrice = research?.prices.find(
    (price) => price.ticker === baseProposal.ticker?.trim().toUpperCase(),
  );
  const priceAssessment = researchPrice
    ? assessResearchPrice(
        researchPrice,
        new Date(),
        getServerEnv().DATA_FRESHNESS_MAX_MINUTES,
      )
    : undefined;
  const proposal: Proposal = research
    ? {
        ...baseProposal,
        research,
        ...(priceAssessment?.usable && priceAssessment.estimate
          ? { researchEstimate: priceAssessment.estimate }
          : {}),
      }
    : baseProposal;
  const policy = evaluatePolicy({
    proposal,
    snapshot: portfolio.value.snapshot,
    mandate: mandate.config,
    now: new Date(),
    freshnessMinutes: getServerEnv().DATA_FRESHNESS_MAX_MINUTES,
    quotedPrice:
      directProposal && request.targetPrice && request.ticker
        ? {
            ticker: request.ticker,
            priceCents: dollarsToCents(request.targetPrice),
          }
        : researchPrice,
  });
  const outcome = discovery
    ? "escalate"
    : directProposal || modelResult?.ok
      ? policy.outcome
      : "blocked";
  const failedChecks = policy.checks.filter((check) => !check.passed);
  if (research) {
    console.info("Research idea completed", {
      sector: request.researchSector ?? "portfolio",
      researchStatus: research.status,
      companyCount: research.candidates?.length ?? 0,
      proposedAction: proposal.action,
      outcome,
      failedChecks: failedChecks.map((check) => check.id),
      eligibleIdeas: discovery
        ? (research.portfolioFit?.filter((fit) => fit.maxTradeValueUsd !== null)
            .length ?? 0)
        : (constraints?.candidates.length ?? 0),
      researchEstimate: Boolean(proposal.researchEstimate),
      constraintReasonCount: constraints?.reasons.length ?? 0,
    });
  }
  const explainedProposal: Proposal = directProposal
    ? {
        ...proposal,
        rationale:
          outcome === "allowed"
            ? "Your proposed trade meets the rules currently enabled for this account. Review the estimated impact before deciding."
            : failedChecks
                .map((check) => check.detail)
                .join(" ")
                .slice(0, 1500),
        evidenceFor: policy.checks
          .filter(
            (check) =>
              check.passed &&
              !check.detail.startsWith("Disabled") &&
              !check.detail.startsWith("Not applicable"),
          )
          .slice(0, 5)
          .map((check) => check.detail),
        evidenceAgainst: failedChecks.slice(0, 5).map((check) => check.detail),
      }
    : proposal;
  const simulation = policy.trade
    ? simulateTrade(portfolio.value.snapshot, policy.trade)
    : null;
  const model = directProposal
    ? "deterministic-direct-check"
    : discovery
      ? "stock-research"
      : modelResult?.ok
        ? modelResult.value.model
        : `${getServerEnv().OPENAI_MODEL} (${modelResult?.error ?? "model_unavailable"})`;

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
          proposal: explainedProposal,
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
    return {
      ok: true,
      value: {
        decisionId,
        outcome,
        proposal: explainedProposal,
        checks: policy.checks,
      },
    };
  } catch {
    return { ok: false, error: "persistence_failed" };
  }
}
