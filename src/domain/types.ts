export type TradeAction = "buy" | "sell";
export type ProposalAction = TradeAction | "hold" | "none";

export interface Position {
  ticker: string;
  quantity: string;
  priceCents: number | null;
}

export interface PortfolioSnapshot {
  fetchedAt: string;
  sourceSyncedAt: string | null;
  cashCents: number | null;
  positions: Position[];
}

export interface Mandate {
  maxPositionPct: number;
  minCashReservePct: number;
  maxOrderNotionalCents: number;
  excludedTickers: string[];
  allowedActions: TradeAction[];
}

export interface ComputedTrade {
  action: TradeAction;
  ticker: string;
  notionalCents: number;
  quantity: string;
  priceCents: number;
}
