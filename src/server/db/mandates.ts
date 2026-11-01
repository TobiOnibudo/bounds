import "server-only";

import { and, desc, eq, sql } from "drizzle-orm";

import { dollarsToCents } from "@/domain/money";
import {
  MandateInputSchema,
  normalizeTickers,
  type MandateInput,
} from "@/domain/mandate";
import type { Mandate } from "@/domain/types";
import { getDatabase } from "@/server/db/client";
import { mandateVersions } from "@/server/db/schema";

export interface StoredMandate {
  id: string;
  version: number;
  config: Mandate;
  createdAt: Date;
}

export function toMandate(input: MandateInput): Mandate {
  return {
    maxPositionPct: input.maxPositionPct,
    minCashReservePct: input.minCashReservePct,
    maxOrderNotionalCents: dollarsToCents(input.maxOrderNotional),
    excludedTickers: normalizeTickers(input.excludedTickers),
    allowedActions: [...new Set(input.allowedActions)],
    enabledRules: input.enabledRules,
  };
}

export async function getActiveMandate(
  userId: string,
): Promise<StoredMandate | null> {
  const [mandate] = await getDatabase()
    .select({
      id: mandateVersions.id,
      version: mandateVersions.version,
      config: mandateVersions.config,
      createdAt: mandateVersions.createdAt,
    })
    .from(mandateVersions)
    .where(eq(mandateVersions.userId, userId))
    .orderBy(desc(mandateVersions.version))
    .limit(1);
  return mandate ?? null;
}

export async function saveMandate(
  userId: string,
  input: unknown,
): Promise<StoredMandate> {
  const parsed = MandateInputSchema.parse(input);
  const config = toMandate(parsed);

  return getDatabase().transaction(async (transaction) => {
    await transaction.execute(
      sql`select pg_advisory_xact_lock(hashtext(${userId}))`,
    );
    const [current] = await transaction
      .select({ version: mandateVersions.version })
      .from(mandateVersions)
      .where(and(eq(mandateVersions.userId, userId)))
      .orderBy(desc(mandateVersions.version))
      .limit(1);
    const [saved] = await transaction
      .insert(mandateVersions)
      .values({
        userId,
        version: (current?.version ?? 0) + 1,
        config,
      })
      .returning({
        id: mandateVersions.id,
        version: mandateVersions.version,
        config: mandateVersions.config,
        createdAt: mandateVersions.createdAt,
      });
    if (!saved) throw new Error("Mandate insert did not return a record");
    return saved;
  });
}

export async function getOrCreateActiveMandate(
  userId: string,
): Promise<StoredMandate> {
  const existing = await getActiveMandate(userId);
  if (existing) return existing;

  return saveMandate(userId, {
    maxPositionPct: 10,
    minCashReservePct: 5,
    maxOrderNotional: 1000,
    excludedTickers: [],
    allowedActions: ["buy", "sell"],
  });
}
