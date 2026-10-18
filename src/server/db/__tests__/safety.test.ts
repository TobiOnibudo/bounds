import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const ids = {
  user: "00000000-0000-4000-8000-000000000001",
  mandate: "00000000-0000-4000-8000-000000000002",
  snapshot: "00000000-0000-4000-8000-000000000003",
  decision: "00000000-0000-4000-8000-000000000004",
};

let database: PGlite;

beforeAll(async () => {
  database = new PGlite();
  for (const file of [
    "0000_wandering_donald_blake.sql",
    "0001_gifted_menace.sql",
  ]) {
    const migration = await readFile(
      join(process.cwd(), "drizzle", file),
      "utf8",
    );
    await database.exec(migration.replaceAll("--> statement-breakpoint", ""));
  }

  await database.query(
    `INSERT INTO users (id, snaptrade_user_ref) VALUES ($1, 'user-ref')`,
    [ids.user],
  );
  await database.query(
    `INSERT INTO mandate_versions (id, user_id, version, config)
     VALUES ($1, $2, 1, '{}'::jsonb)`,
    [ids.mandate, ids.user],
  );
  await database.query(
    `INSERT INTO portfolio_snapshots
       (id, user_id, account_ref, payload, fetched_at)
     VALUES ($1, $2, 'account-ref', '{}'::jsonb, now())`,
    [ids.snapshot, ids.user],
  );
  await database.query(
    `INSERT INTO decisions
       (id, user_id, snapshot_id, mandate_version_id, model, proposal, checks, outcome)
     VALUES ($1, $2, $3, $4, 'test-model', '{}'::jsonb, '[]'::jsonb, 'blocked')`,
    [ids.decision, ids.user, ids.snapshot, ids.mandate],
  );
});

describe("database safety", () => {
  it("creates mandate versions without changing old decision references", async () => {
    const secondMandate = "00000000-0000-4000-8000-000000000005";
    await database.query(
      `INSERT INTO mandate_versions (id, user_id, version, config)
       VALUES ($1, $2, 2, '{"maxPositionPct": 5}'::jsonb)`,
      [secondMandate, ids.user],
    );
    const result = await database.query<{ mandate_version_id: string }>(
      `SELECT mandate_version_id FROM decisions WHERE id = $1`,
      [ids.decision],
    );
    expect(result.rows[0]?.mandate_version_id).toBe(ids.mandate);
  });

  it("rejects updates to decision records", async () => {
    await expect(
      database.query(`UPDATE decisions SET model = 'changed' WHERE id = $1`, [
        ids.decision,
      ]),
    ).rejects.toThrow("decision records are immutable");
  });

  it("rejects direct deletes of decision records", async () => {
    await expect(
      database.query(`DELETE FROM decisions WHERE id = $1`, [ids.decision]),
    ).rejects.toThrow("decision records are immutable");
  });

  it("rolls back an incomplete agent-run write", async () => {
    const accountRef = "rollback-account";
    await database.exec("BEGIN");
    try {
      await database.query(
        `INSERT INTO portfolio_snapshots (user_id, account_ref, payload, fetched_at)
         VALUES ($1, $2, '{}'::jsonb, now())`,
        [ids.user, accountRef],
      );
      throw new Error("simulated decision insert failure");
    } catch {
      await database.exec("ROLLBACK");
    }

    const result = await database.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM portfolio_snapshots WHERE account_ref = $1`,
      [accountRef],
    );
    expect(result.rows[0]?.count).toBe(0);
  });

  it("allows cascading decision deletion only through the protected user path", async () => {
    const receipt = await database.query<{ receipt_id: string }>(
      `SELECT delete_bounds_user($1::uuid) AS receipt_id`,
      [ids.user],
    );
    const decisions = await database.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM decisions WHERE user_id = $1`,
      [ids.user],
    );
    const receipts = await database.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM data_deletion_receipts WHERE id = $1`,
      [receipt.rows[0]?.receipt_id],
    );
    expect(decisions.rows[0]?.count).toBe(0);
    expect(receipts.rows[0]?.count).toBe(1);
  });
});
