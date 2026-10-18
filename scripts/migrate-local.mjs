import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import pg from "pg";

const { Pool } = pg;
const root = fileURLToPath(new URL("..", import.meta.url));
const connectionString =
  process.env.DATABASE_URL_UNPOOLED ??
  "postgresql://bounds:bounds_local@127.0.0.1:5434/bounds";
const journal = JSON.parse(
  await readFile(join(root, "drizzle", "meta", "_journal.json"), "utf8"),
);
const pool = new Pool({ connectionString });

async function queryWithRetry(sql, values = []) {
  let lastError;
  for (let attempt = 0; attempt < 15; attempt += 1) {
    try {
      return await pool.query(sql, values);
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  throw lastError;
}

try {
  await queryWithRetry('CREATE SCHEMA IF NOT EXISTS "drizzle"');
  await queryWithRetry(`
    CREATE TABLE IF NOT EXISTS "drizzle"."__drizzle_migrations" (
      "id" serial PRIMARY KEY,
      "hash" text NOT NULL,
      "created_at" bigint
    )
  `);

  const applied = await queryWithRetry(
    'SELECT "hash" FROM "drizzle"."__drizzle_migrations" ORDER BY "id"',
  );
  const appliedHashes = new Set(applied.rows.map((row) => row.hash));

  for (const entry of journal.entries) {
    const migrationPath = join(root, "drizzle", `${entry.tag}.sql`);
    const migration = await readFile(migrationPath, "utf8");
    const hash = createHash("sha256").update(migration).digest("hex");

    if (appliedHashes.has(hash)) continue;

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (const statement of migration.split("--> statement-breakpoint")) {
        if (statement.trim()) await client.query(statement);
      }
      await client.query(
        'INSERT INTO "drizzle"."__drizzle_migrations" ("hash", "created_at") VALUES ($1, $2)',
        [hash, entry.when],
      );
      await client.query("COMMIT");
      console.log(`Applied ${entry.tag}`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  console.log("Local migrations are up to date.");
} finally {
  await pool.end();
}
