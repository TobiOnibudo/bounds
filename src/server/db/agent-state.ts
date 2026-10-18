import "server-only";

import { eq } from "drizzle-orm";

import { getDatabase } from "@/server/db/client";
import { agentState, auditEvents } from "@/server/db/schema";

export async function isAgentPaused(userId: string): Promise<boolean> {
  const [state] = await getDatabase()
    .select({ paused: agentState.paused })
    .from(agentState)
    .where(eq(agentState.userId, userId))
    .limit(1);
  return state?.paused ?? false;
}

export async function setAgentPaused(
  userId: string,
  paused: boolean,
): Promise<void> {
  await getDatabase().transaction(async (transaction) => {
    await transaction
      .insert(agentState)
      .values({ userId, paused, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: agentState.userId,
        set: { paused, updatedAt: new Date() },
      });
    await transaction.insert(auditEvents).values({
      userId,
      type: paused ? "agent_paused" : "agent_resumed",
      metadata: {},
    });
  });
}
