import Decimal from "decimal.js";

import { multiplyMoney } from "@/domain/money";
import type {
  ComputedTrade,
  PortfolioSnapshot,
  Position,
} from "@/domain/types";

export interface Allocation {
  ticker: string;
  valueCents: number;
  weightBps: number;
}

export interface PortfolioSummary {
  totalCents: number;
  allocations: Allocation[];
}

export interface Simulation {
  before: PortfolioSummary;
  after: PortfolioSummary;
  cashBeforeCents: number;
  cashAfterCents: number;
}

export function positionValueCents(position: Position): number | null {
  if (position.priceCents === null) return null;
  return multiplyMoney(position.quantity, position.priceCents);
}

function allocateBasisPoints(
  entries: Array<{ ticker: string; valueCents: number }>,
  totalCents: number,
): Allocation[] {
  if (totalCents <= 0) {
    return entries.map((entry) => ({ ...entry, weightBps: 0 }));
  }

  const weighted = entries.map((entry, index) => {
    const exact = new Decimal(entry.valueCents).mul(10_000).div(totalCents);
    const floor = exact.floor().toNumber();
    return { ...entry, index, floor, remainder: exact.minus(floor) };
  });
  let remaining = 10_000 - weighted.reduce((sum, item) => sum + item.floor, 0);
  const ranked = [...weighted].sort((a, b) => {
    const remainderOrder = b.remainder.comparedTo(a.remainder);
    return remainderOrder || a.index - b.index;
  });
  const bonuses = new Set(ranked.slice(0, remaining).map((item) => item.index));
  remaining = Math.max(remaining, 0);

  return weighted.map(({ ticker, valueCents, floor, index }) => ({
    ticker,
    valueCents,
    weightBps: floor + (remaining > 0 && bonuses.has(index) ? 1 : 0),
  }));
}

export function summarizePortfolio(
  snapshot: PortfolioSnapshot,
): PortfolioSummary | null {
  if (snapshot.cashCents === null) return null;

  const positions: Array<{ ticker: string; valueCents: number }> = [];
  for (const position of snapshot.positions) {
    const valueCents = positionValueCents(position);
    if (valueCents === null) return null;
    positions.push({ ticker: position.ticker, valueCents });
  }

  const entries = [
    ...positions,
    { ticker: "CASH", valueCents: snapshot.cashCents },
  ];
  const totalCents = entries.reduce((sum, entry) => sum + entry.valueCents, 0);
  return { totalCents, allocations: allocateBasisPoints(entries, totalCents) };
}

export function simulateTrade(
  snapshot: PortfolioSnapshot,
  trade: ComputedTrade,
): Simulation | null {
  const pricedSnapshot = {
    ...snapshot,
    positions: snapshot.positions.map((position) =>
      position.ticker === trade.ticker
        ? { ...position, priceCents: trade.priceCents }
        : position,
    ),
  };
  const before = summarizePortfolio(pricedSnapshot);
  if (!before || snapshot.cashCents === null) return null;

  const direction = trade.action === "buy" ? 1 : -1;
  const positions = pricedSnapshot.positions.map((position) => ({
    ...position,
  }));
  const existing = positions.find(
    (position) => position.ticker === trade.ticker,
  );

  if (existing) {
    existing.quantity = new Decimal(existing.quantity)
      .plus(new Decimal(trade.quantity).mul(direction))
      .toFixed(8);
  } else if (trade.action === "buy") {
    positions.push({
      ticker: trade.ticker,
      quantity: trade.quantity,
      priceCents: trade.priceCents,
    });
  } else {
    return null;
  }

  if (existing && new Decimal(existing.quantity).isNegative()) return null;

  const cashAfterCents = snapshot.cashCents - direction * trade.notionalCents;
  if (cashAfterCents < 0) return null;

  const after = summarizePortfolio({
    ...snapshot,
    cashCents: cashAfterCents,
    positions,
  });
  if (!after) return null;

  return {
    before,
    after,
    cashBeforeCents: snapshot.cashCents,
    cashAfterCents,
  };
}
