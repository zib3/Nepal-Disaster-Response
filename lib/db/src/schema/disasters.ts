import { pgTable, text, serial, timestamp, integer, pgEnum, doublePrecision } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const disasterSeverityEnum = pgEnum("disaster_severity", ["Critical", "High", "Medium", "Low"]);

export const disastersTable = pgTable("disasters", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(),
  location: text("location").notNull(),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  severity: disasterSeverityEnum("severity").notNull().default("Medium"),
  affected: integer("affected").notNull(),
  reportedAt: timestamp("reported_at", { withTimezone: true }).notNull().defaultNow(),
  description: text("description"),
});

export const insertDisasterSchema = createInsertSchema(disastersTable).omit({
  id: true,
});

export type InsertDisaster = z.infer<typeof insertDisasterSchema>;
export type Disaster = typeof disastersTable.$inferSelect;
