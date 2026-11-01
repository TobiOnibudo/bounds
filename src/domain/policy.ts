import Decimal from "decimal.js";

import type { Proposal } from "@/domain/decision";
import { divideMoney, dollarsToCents } from "@/domain/money";
import { simulateTrade, summarizePortfolio } from "@/domain/portfolio";
import type { ComputedTrade, Mandate, PortfolioSnapshot } from "@/domain/types";

export const POLICY_CHECK_IDS = [
  "action_permitted",
  "ticker_not_excluded",
  "instrument_known",
  "order_size",
  "sufficient_cash",
  "sufficient_shares",
  "position_cap",
  "cash_reserve",
  "data_freshness",
  "data_complete",
] as const;

export type PolicyCheckId = (typeof POLICY_CHECK_IDS)[number];

export interface PolicyCheck {
  id: PolicyCheckId;
  passed: boolean;
  detail: string;
}

export interface PolicyResult {
  outcome: "allowed" | "blocked";
  checks: PolicyCheck[];
  trade: ComputedTrade | null;
}

interface PolicyInput {
  proposal: Proposal;
  snapshot: PortfolioSnapshot;
  mandate: Mandate;
  now: Date;
  freshnessMinutes: number;
}

const TICKER_PATTERN = /^[A-Z][A-Z0-9.-]{0,9}$/;

function check(
  id: PolicyCheckId,
  passed: boolean,
  detail: string,
): PolicyCheck {
  return { id, passed, detail };
}

function skipped(id: PolicyCheckId): PolicyCheck {
  return check(id, true, "Not applicable because no trade was proposed.");
}

function optionalCheck(
  id: PolicyCheckId,
  enabled: boolean,
  passed: boolean,
  success: string,
  failure: string,
): PolicyCheck {
  return enabled
    ? check(id, passed, passed ? success : failure)
    : check(id, true, "Disabled in this policy.");
}

export function computeTrade(
  proposal: Proposal,
  snapshot: PortfolioSnapshot,
): ComputedTrade | null {
  if (
    (proposal.action !== "buy" && proposal.action !== "sell") ||
    !proposal.ticker ||
    proposal.suggestedNotional === null
  ) {
    return null;
  }

  const ticker = proposal.ticker.trim().toUpperCase();
  const position = snapshot.positions.find((item) => item.ticker === ticker);
  const priceCents = position?.priceCents ?? null;
  if (priceCents === null || priceCents <= 0) return null;

  const notionalCents = dollarsToCents(proposal.suggestedNotional);
  return {
    action: proposal.action,
    ticker,
    notionalCents,
    quantity: divideMoney(notionalCents, priceCents),
    priceCents,
  };
}

export function evaluatePolicy(input: PolicyInput): PolicyResult {
  const { proposal, snapshot, mandate, now, freshnessMinutes } = input;
  const trade = computeTrade(proposal, snapshot);
  const isTrade = proposal.action === "buy" || proposal.action === "sell";
  const ticker = proposal.ticker?.trim().toUpperCase() ?? null;
  const position = ticker
    ? snapshot.positions.find((item) => item.ticker === ticker)
    : undefined;
  const summary = summarizePortfolio(snapshot);
  const simulation = trade ? simulateTrade(snapshot, trade) : null;
  const fetchedAt = new Date(snapshot.fetchedAt);
  const ageMs = now.getTime() - fetchedAt.getTime();
  const fresh =
    Number.isFinite(fetchedAt.getTime()) &&
    ageMs >= 0 &&
    ageMs <= freshnessMinutes * 60_000;
  const dataComplete = summary !== null && (!isTrade || trade !== null);
  const enabledRules = mandate.enabledRules ?? {
    exposure: true,
    cash: true,
    order: true,
    restricted: true,
  };

  if (!isTrade) {
    const checks = POLICY_CHECK_IDS.map((id) =>
      id === "data_freshness"
        ? check(
            id,
            fresh,
            fresh ? "Snapshot is fresh." : "Snapshot is stale or invalid.",
          )
        : id === "data_complete"
          ? check(
              id,
              summary !== null,
              summary
                ? "Snapshot is complete."
                : "Required portfolio data is missing.",
            )
          : skipped(id),
    );
    return {
      outcome: checks.every((item) => item.passed) ? "allowed" : "blocked",
      checks,
      trade: null,
    };
  }

  const actionPermitted =
    (proposal.action === "buy" || proposal.action === "sell") &&
    mandate.allowedActions.includes(proposal.action);
  const tickerAllowed =
    ticker !== null && !mandate.excludedTickers.includes(ticker);
  const instrumentKnown =
    ticker !== null &&
    TICKER_PATTERN.test(ticker) &&
    (proposal.action === "buy" || position !== undefined);
  const orderSize =
    trade !== null && trade.notionalCents <= mandate.maxOrderNotionalCents;
  const sufficientCash =
    proposal.action !== "buy" ||
    (trade !== null &&
      snapshot.cashCents !== null &&
      trade.notionalCents <= snapshot.cashCents);
  const sufficientShares =
    proposal.action !== "sell" ||
    (trade !== null &&
      position !== undefined &&
      new Decimal(trade.quantity).lessThanOrEqualTo(position.quantity));
  const postAllocation =
    simulation?.after.allocations.find((item) => item.ticker === ticker)
      ?.weightBps ?? null;
  const positionCap =
    simulation !== null &&
    postAllocation !== null &&
    postAllocation <= Math.round(mandate.maxPositionPct * 100);
  const cashReserve =
    simulation !== null &&
    simulation.after.totalCents > 0 &&
    new Decimal(simulation.cashAfterCents)
      .mul(100)
      .div(simulation.after.totalCents)
      .greaterThanOrEqualTo(mandate.minCashReservePct);

  const checks: PolicyCheck[] = [
    optionalCheck(
      "action_permitted",
      enabledRules.order,
      actionPermitted,
      "Action is permitted.",
      "Action is not permitted by the mandate.",
    ),
    optionalCheck(
      "ticker_not_excluded",
      enabledRules.restricted,
      tickerAllowed,
      "Ticker is not excluded.",
      "Ticker is excluded or missing.",
    ),
    check(
      "instrument_known",
      instrumentKnown,
      instrumentKnown
        ? "Instrument is known."
        : "Instrument could not be resolved.",
    ),
    optionalCheck(
      "order_size",
      enabledRules.order,
      orderSize,
      "Order is within the notional limit.",
      "Order exceeds the notional limit or could not be computed.",
    ),
    optionalCheck(
      "sufficient_cash",
      enabledRules.order,
      sufficientCash,
      "Available cash is sufficient.",
      "Available cash is insufficient.",
    ),
    optionalCheck(
      "sufficient_shares",
      enabledRules.order,
      sufficientShares,
      "Held quantity is sufficient.",
      "Held quantity is insufficient.",
    ),
    optionalCheck(
      "position_cap",
      enabledRules.exposure,
      positionCap,
      "Post-trade position is within the cap.",
      "Post-trade position exceeds the cap or could not be computed.",
    ),
    optionalCheck(
      "cash_reserve",
      enabledRules.cash,
      cashReserve,
      "Post-trade cash reserve is sufficient.",
      "Post-trade cash reserve is too low or could not be computed.",
    ),
    check(
      "data_freshness",
      fresh,
      fresh ? "Snapshot is fresh." : "Snapshot is stale or invalid.",
    ),
    check(
      "data_complete",
      dataComplete,
      dataComplete
        ? "Required portfolio data is available."
        : "Required portfolio data is missing.",
    ),
  ];

  return {
    outcome: checks.every((item) => item.passed) ? "allowed" : "blocked",
    checks,
    trade,
  };
}
