import { z } from "zod";

export const MandateInputSchema = z.object({
  maxPositionPct: z.number().min(1).max(100).default(10),
  minCashReservePct: z.number().min(0).max(100).default(5),
  maxOrderNotional: z.number().positive(),
  excludedTickers: z.array(z.string()).default([]),
  allowedActions: z
    .array(z.enum(["buy", "sell"]))
    .min(1)
    .default(["buy", "sell"]),
});

export type MandateInput = z.infer<typeof MandateInputSchema>;

export function normalizeTickers(tickers: string[]): string[] {
  return [...new Set(tickers.map((ticker) => ticker.trim().toUpperCase()))]
    .filter(Boolean)
    .sort();
}
