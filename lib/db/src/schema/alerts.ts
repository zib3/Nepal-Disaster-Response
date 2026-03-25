import { pgTable, text, serial, timestamp, integer, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const alertSeverityEnum = pgEnum("alert_severity", ["Critical", "High", "Medium", "Low"]);
export const alertStatusEnum = pgEnum("alert_status", ["Active", "Monitoring", "Advisory", "Resolved"]);

export const alertsTable = pgTable("alerts", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(),
  location: text("location").notNull(),
  severity: alertSeverityEnum("severity").notNull().default("Medium"),
  status: alertStatusEnum("status").notNull().default("Active"),
  affected: integer("affected").notNull(),
  issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  message: text("message"),
  createdById: integer("created_by_id").references(() => usersTable.id),
});

export const insertAlertSchema = createInsertSchema(alertsTable).omit({
  id: true,
});

export type InsertAlert = z.infer<typeof insertAlertSchema>;
export type Alert = typeof alertsTable.$inferSelect;
