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
export const POLICY_CHECK_LABELS: Record<PolicyCheckId, string> = {
  action_permitted: "Buy or sell permission",
  ticker_not_excluded: "Restricted stocks",
  instrument_known: "Stock identification",
  order_size: "Trade value",
  sufficient_cash: "Cash available",
  sufficient_shares: "Shares available",
  position_cap: "Position size",
  cash_reserve: "Cash reserve",
  data_freshness: "Data freshness",
  data_complete: "Required information",
};

export interface PolicyCheck {
  id: PolicyCheckId;
  passed: boolean;
  detail: string;
  status?: "passed" | "failed" | "not_run";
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
  quotedPrice?: { ticker: string; priceCents: number; asOf?: string };
}

const TICKER_PATTERN = /^[A-Z][A-Z0-9.-]{0,9}$/;

function check(
  id: PolicyCheckId,
  passed: boolean,
  detail: string,
  status: PolicyCheck["status"] = passed ? "passed" : "failed",
): PolicyCheck {
  return { id, passed, detail, status };
}

function skipped(id: PolicyCheckId): PolicyCheck {
  return check(
    id,
    true,
    "Not applicable because no trade was proposed.",
    "not_run",
  );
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
    : check(id, true, "Disabled in your rules.", "not_run");
}

export function computeTrade(
  proposal: Proposal,
  snapshot: PortfolioSnapshot,
  priceOverride?: number,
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
  const priceCents = priceOverride ?? position?.priceCents ?? null;
  if (
    priceCents === null ||
    !Number.isSafeInteger(priceCents) ||
    priceCents <= 0
  )
    return null;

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
  const quotedPrice =
    input.quotedPrice &&
    input.quotedPrice.ticker === proposal.ticker?.trim().toUpperCase()
      ? input.quotedPrice.priceCents
      : undefined;
  const trade = computeTrade(proposal, snapshot, quotedPrice);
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
  const quoteTime =
    quotedPrice !== undefined && input.quotedPrice?.asOf
      ? new Date(input.quotedPrice.asOf)
      : null;
  const quoteAge = quoteTime ? now.getTime() - quoteTime.getTime() : 0;
  const quoteFresh =
    !quoteTime ||
    (Number.isFinite(quoteTime.getTime()) &&
      quoteAge >= 0 &&
      quoteAge <= freshnessMinutes * 60_000);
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
      "Action is not permitted by your rules.",
    ),
    optionalCheck(
      "ticker_not_excluded",
      enabledRules.restricted,
      tickerAllowed,
      "This stock is not on your restricted list.",
      "This stock is restricted or no ticker was supplied.",
    ),
    check(
      "instrument_known",
      instrumentKnown,
      instrumentKnown
        ? "The investment can be identified."
        : "Bounds could not identify this investment.",
    ),
    optionalCheck(
      "order_size",
      enabledRules.order,
      orderSize,
      trade
        ? `This $${(trade.notionalCents / 100).toFixed(2)} trade is within your $${(mandate.maxOrderNotionalCents / 100).toFixed(2)} limit.`
        : "The trade value could not be calculated.",
      trade
        ? `This $${(trade.notionalCents / 100).toFixed(2)} trade exceeds your $${(mandate.maxOrderNotionalCents / 100).toFixed(2)} limit.`
        : "The trade value could not be calculated.",
    ),
    proposal.action === "sell"
      ? check(
          "sufficient_cash",
          true,
          "Not applicable because this trade sells shares.",
          "not_run",
        )
      : optionalCheck(
          "sufficient_cash",
          enabledRules.order,
          sufficientCash,
          "Available cash is sufficient.",
          "Available cash is insufficient.",
        ),
    proposal.action === "buy"
      ? check(
          "sufficient_shares",
          true,
          "Not applicable because this trade buys shares.",
          "not_run",
        )
      : optionalCheck(
          "sufficient_shares",
          enabledRules.order,
          sufficientShares,
          "You hold enough shares for this sale.",
          "You do not hold enough shares for this sale.",
        ),
    optionalCheck(
      "position_cap",
      enabledRules.exposure,
      positionCap,
      `${ticker} would be ${((postAllocation ?? 0) / 100).toFixed(1)}% of your portfolio, within your ${mandate.maxPositionPct}% limit.`,
      postAllocation === null
        ? "The position size could not be calculated."
        : `${ticker} would be ${(postAllocation / 100).toFixed(1)}% of your portfolio, above your ${mandate.maxPositionPct}% limit.`,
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
      fresh && quoteFresh,
      !fresh
        ? "Your portfolio update is too old. Refresh it and try again."
        : !quoteFresh
          ? "The reported market price is too old for this check. Enter an updated price to check the trade."
          : "The portfolio and supplied price data are recent enough for this check.",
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
