import "server-only";

import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";

import { getServerEnv } from "@/lib/env";
import * as schema from "@/server/db/schema";

neonConfig.webSocketConstructor = ws;

let database: ReturnType<typeof createDatabase> | undefined;

function createDatabase() {
  const pool = new Pool({ connectionString: getServerEnv().DATABASE_URL });
  return drizzle({ client: pool, schema });
}

export function getDatabase() {
  database ??= createDatabase();
  return database;
}
