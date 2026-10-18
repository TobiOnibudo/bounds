import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import type { Proposal } from "@/domain/decision";
import type { PolicyCheck } from "@/domain/policy";
import type { Simulation } from "@/domain/portfolio";
import type { Mandate, PortfolioSnapshot } from "@/domain/types";

export const decisionOutcome = pgEnum("decision_outcome", [
  "allowed",
  "blocked",
  "escalate",
]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    snaptradeUserRef: text("snaptrade_user_ref").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("users_snaptrade_user_ref_idx").on(table.snaptradeUserRef),
  ],
);

export const mandateVersions = pgTable(
  "mandate_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    config: jsonb("config").$type<Mandate>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("mandate_versions_user_version_idx").on(
      table.userId,
      table.version,
    ),
    index("mandate_versions_user_created_idx").on(
      table.userId,
      table.createdAt,
    ),
  ],
);

export const portfolioSnapshots = pgTable(
  "portfolio_snapshots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accountRef: text("account_ref").notNull(),
    payload: jsonb("payload").$type<PortfolioSnapshot>().notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull(),
    sourceSyncedAt: timestamp("source_synced_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("portfolio_snapshots_user_created_idx").on(
      table.userId,
      table.createdAt,
    ),
  ],
);

export const decisions = pgTable(
  "decisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    snapshotId: uuid("snapshot_id")
      .notNull()
      .references(() => portfolioSnapshots.id),
    mandateVersionId: uuid("mandate_version_id")
      .notNull()
      .references(() => mandateVersions.id),
    model: text("model").notNull(),
    proposal: jsonb("proposal").$type<Proposal>().notNull(),
    checks: jsonb("checks").$type<PolicyCheck[]>().notNull(),
    outcome: decisionOutcome("outcome").notNull(),
    simulation: jsonb("simulation").$type<Simulation | null>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("decisions_user_created_idx").on(table.userId, table.createdAt),
  ],
);

export const agentState = pgTable("agent_state", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  paused: boolean("paused").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const auditEvents = pgTable(
  "audit_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("audit_events_user_created_idx").on(table.userId, table.createdAt),
  ],
);

// Stores no user identifier; it only proves that the privileged deletion path ran.
export const dataDeletionReceipts = pgTable("data_deletion_receipts", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
