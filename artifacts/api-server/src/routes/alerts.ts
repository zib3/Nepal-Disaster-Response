import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, alertsTable, usersTable } from "@workspace/db";
import {
  ListAlertsResponse,
  CreateAlertBody,
  ListRecentAlertsResponse,
} from "@workspace/api-zod";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { emitToRoom } from "../lib/socket";

const router: IRouter = Router();

function humanizeTime(date: Date): string {
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

router.get("/alerts/recent", requireAuth, async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      id: alertsTable.id,
      type: alertsTable.type,
      location: alertsTable.location,
      severity: alertsTable.severity,
      affected: alertsTable.affected,
      status: alertsTable.status,
      issuedAt: alertsTable.issuedAt,
    })
    .from(alertsTable)
    .orderBy(desc(alertsTable.issuedAt))
    .limit(10);

  const data = ListRecentAlertsResponse.parse({
    success: true,
    data: rows.map((r) => ({
      id: r.id,
      type: r.type,
      location: r.location,
      time: humanizeTime(r.issuedAt),
      severity: r.severity,
      affected: r.affected,
      status: r.status,
    })),
  });
  res.json(data);
});

router.get("/alerts", requireAuth, async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      id: alertsTable.id,
      type: alertsTable.type,
      location: alertsTable.location,
      severity: alertsTable.severity,
      status: alertsTable.status,
      affected: alertsTable.affected,
      issuedAt: alertsTable.issuedAt,
      resolvedAt: alertsTable.resolvedAt,
      message: alertsTable.message,
      createdById: alertsTable.createdById,
      createdByName: usersTable.name,
      createdByEmail: usersTable.email,
    })
    .from(alertsTable)
    .leftJoin(usersTable, eq(alertsTable.createdById, usersTable.id))
    .orderBy(desc(alertsTable.issuedAt));

  const data = ListAlertsResponse.parse({
    success: true,
    count: rows.length,
    data: rows.map((r) => ({
      id: r.id,
      type: r.type,
      location: r.location,
      severity: r.severity,
      status: r.status,
      affected: r.affected,
      issuedAt: r.issuedAt,
      resolvedAt: r.resolvedAt ?? null,
      message: r.message,
      createdById: r.createdById,
      createdByName: r.createdByName ?? null,
      createdByEmail: r.createdByEmail ?? null,
    })),
  });
  res.json(data);
});

router.post("/alerts", requireAuth, async (req: AuthRequest, res): Promise<void> => {
  const parsed = CreateAlertBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.message });
    return;
  }

  const { type, location, affected, severity, status, issuedAt, resolvedAt, message } = parsed.data;

  const [alert] = await db
    .insert(alertsTable)
    .values({
      type,
      location,
      affected,
      severity: severity ?? "Medium",
      status: status ?? "Active",
      issuedAt: issuedAt ? new Date(issuedAt as string) : new Date(),
      resolvedAt: resolvedAt ? new Date(resolvedAt as string) : null,
      message: message ?? null,
      createdById: req.userId ?? null,
    })
    .returning();

  const payload = {
    id: alert.id,
    type: alert.type,
    location: alert.location,
    severity: alert.severity,
    status: alert.status,
    affected: alert.affected,
    issuedAt: alert.issuedAt.toISOString(),
    resolvedAt: alert.resolvedAt?.toISOString() ?? null,
    message: alert.message,
    createdById: alert.createdById,
    createdByName: null,
    createdByEmail: null,
  };

  emitToRoom("new-alert", payload);

  res.status(201).json({ success: true, data: payload });
});

export default router;
