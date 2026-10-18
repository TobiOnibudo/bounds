import "server-only";

import { and, desc, eq } from "drizzle-orm";

import { getDatabase } from "@/server/db/client";
import {
  decisions,
  mandateVersions,
  portfolioSnapshots,
} from "@/server/db/schema";

export async function listDecisions(userId: string) {
  return getDatabase()
    .select({
      id: decisions.id,
      proposal: decisions.proposal,
      outcome: decisions.outcome,
      model: decisions.model,
      createdAt: decisions.createdAt,
    })
    .from(decisions)
    .where(eq(decisions.userId, userId))
    .orderBy(desc(decisions.createdAt));
}

export async function getDecision(userId: string, id: string) {
  const [decision] = await getDatabase()
    .select({
      id: decisions.id,
      proposal: decisions.proposal,
      checks: decisions.checks,
      outcome: decisions.outcome,
      simulation: decisions.simulation,
      model: decisions.model,
      createdAt: decisions.createdAt,
      snapshot: portfolioSnapshots.payload,
      mandate: mandateVersions.config,
      mandateVersion: mandateVersions.version,
    })
    .from(decisions)
    .innerJoin(
      portfolioSnapshots,
      eq(decisions.snapshotId, portfolioSnapshots.id),
    )
    .innerJoin(
      mandateVersions,
      eq(decisions.mandateVersionId, mandateVersions.id),
    )
    .where(and(eq(decisions.id, id), eq(decisions.userId, userId)))
    .limit(1);
  return decision ?? null;
}
