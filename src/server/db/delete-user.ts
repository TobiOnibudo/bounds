import "server-only";

import { sql } from "drizzle-orm";

import { getDatabase } from "@/server/db/client";

export async function deleteUserData(userId: string): Promise<string> {
  const result = await getDatabase().execute<{ receipt_id: string }>(
    sql`select delete_bounds_user(${userId}::uuid) as receipt_id`,
  );
  const receipt = result.rows[0]?.receipt_id;
  if (!receipt) throw new Error("Data deletion did not return a receipt");
  return receipt;
}
