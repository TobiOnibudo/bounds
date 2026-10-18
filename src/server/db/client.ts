import "server-only";

import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { drizzle as drizzleNode } from "drizzle-orm/node-postgres";
import { Pool as NodePool } from "pg";
import ws from "ws";

import { getServerEnv } from "@/lib/env";
import * as schema from "@/server/db/schema";

neonConfig.webSocketConstructor = ws;

let database: ReturnType<typeof createDatabase> | undefined;

function createDatabase() {
  const connectionString = getServerEnv().DATABASE_URL;
  const connectionUrl = new URL(connectionString);
  const isLocalPostgres =
    connectionUrl.protocol === "postgres:" ||
    connectionUrl.protocol === "postgresql:"
      ? connectionUrl.hostname === "localhost" ||
        connectionUrl.hostname === "127.0.0.1"
      : false;

  if (isLocalPostgres) {
    const pool = new NodePool({ connectionString });
    return drizzleNode({ client: pool, schema }) as unknown as ReturnType<
      typeof drizzle
    >;
  }

  const pool = new Pool({ connectionString });
  return drizzle({ client: pool, schema });
}

export function getDatabase() {
  database ??= createDatabase();
  return database;
}
