import { pgTable, text, serial, timestamp, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { sql } from "drizzle-orm";

export const auditLogsTable = pgTable("audit_logs", {
  id: serial("id").primaryKey(),

  actorId: integer("actor_id").references(() => usersTable.id),
  eventType: text("event_type").notNull(),

  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id"),

  metadata: jsonb("metadata").notNull().default(sql`'{}'::jsonb`),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAuditLogSchema = createInsertSchema(auditLogsTable).omit({
  id: true,
  createdAt: true,
});

export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type AuditLog = typeof auditLogsTable.$inferSelect;

