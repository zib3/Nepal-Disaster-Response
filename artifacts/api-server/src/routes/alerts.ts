import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, alertsTable, usersTable, auditLogsTable, notificationsTable } from "@workspace/db";
import {
  ListAlertsResponse,
  CreateAlertBody,
  ListRecentAlertsResponse,
} from "@workspace/api-zod";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { emitToRoomV1 } from "../lib/socket";
import { requireRole } from "../middlewares/rbac";

const router: IRouter = Router();

const canCreateAlerts = requireRole(["admin", "responder", "coordinator"]);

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
      lat: alertsTable.lat,
      lng: alertsTable.lng,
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
        lat: r.lat ?? null,
        lng: r.lng ?? null,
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
      lat: alertsTable.lat,
      lng: alertsTable.lng,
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
        lat: r.lat ?? null,
        lng: r.lng ?? null,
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

router.post("/alerts", requireAuth, canCreateAlerts, async (req: AuthRequest, res): Promise<void> => {
  const parsed = CreateAlertBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.message });
    return;
  }

  const { type, location, affected, severity, status, issuedAt, resolvedAt, message, lat, lng } = parsed.data;

  const [alert] = await db
    .insert(alertsTable)
    .values({
      type,
      location,
      affected,
      severity: severity ?? "Medium",
      status: status ?? "Active",
      issuedAt: issuedAt ?? new Date(),
      resolvedAt: resolvedAt ?? null,
      message: message ?? null,
      lat: lat ?? null,
      lng: lng ?? null,
      createdById: req.userId ?? null,
    })
    .returning();

  // Audit + notification for alert creation (MVP: notify the creator).
  if (req.userId) {
    await db.insert(auditLogsTable).values({
      actorId: req.userId,
      eventType: "ALERT_CREATED",
      entityType: "alert",
      entityId: alert.id,
      metadata: { type: alert.type, location: alert.location },
    });

    const [notification] = await db
      .insert(notificationsTable)
      .values({
        recipientId: req.userId,
        type: "alert_created",
        entityType: "alert",
        entityId: alert.id,
        metadata: { type: alert.type, location: alert.location },
      })
      .returning();

    emitToRoomV1("notification-new", {
      id: notification.id,
      type: notification.type,
      entityType: notification.entityType,
      entityId: notification.entityId,
      metadata: notification.metadata ?? {},
    });
  }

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
    lat: alert.lat ?? null,
    lng: alert.lng ?? null,
  };

  emitToRoomV1("new-alert", payload);

  res.status(201).json({ success: true, data: payload });
});

router.patch("/alerts/:id/ack", requireAuth, canCreateAlerts, async (req: AuthRequest, res): Promise<void> => {
  const alertId = Number(req.params.id);
  if (!Number.isInteger(alertId) || alertId <= 0) {
    res.status(400).json({ message: "Invalid alert id" });
    return;
  }

  const allowedStatuses = ["Active", "Monitoring", "Advisory", "Resolved"];
  const status = typeof req.body?.status === "string" ? req.body.status : undefined;
  const message = typeof req.body?.message === "string" ? req.body.message : undefined;

  if (!status || !allowedStatuses.includes(status)) {
    res.status(400).json({ message: "Invalid or missing status" });
    return;
  }

  if (!req.userId) {
    res.status(401).json({ message: "No user id found" });
    return;
  }

  const [existing] = await db.select().from(alertsTable).where(eq(alertsTable.id, alertId));
  if (!existing) {
    res.status(404).json({ message: "Alert not found" });
    return;
  }

  const [updated] = await db
    .update(alertsTable)
    .set({
      status,
      acknowledgedAt: new Date(),
      acknowledgedById: req.userId,
      resolvedAt: status === "Resolved" ? new Date() : null,
      message: message !== undefined ? message : existing.message ?? null,
    })
    .where(eq(alertsTable.id, alertId))
    .returning();

  await db.insert(auditLogsTable).values({
    actorId: req.userId,
    eventType: "ALERT_ACKED",
    entityType: "alert",
    entityId: alertId,
    metadata: { status },
  });

  // Notify: alert creator + actor (unique).
  const recipients = Array.from(new Set([existing.createdById ?? null, req.userId])).filter(
    (v): v is number => typeof v === "number",
  );

  for (const recipientId of recipients) {
    const [notification] = await db
      .insert(notificationsTable)
      .values({
        recipientId,
        type: "alert_acknowledged",
        entityType: "alert",
        entityId: alertId,
        metadata: { status },
      })
      .returning();

    emitToRoomV1("notification-new", {
      id: notification.id,
      type: notification.type,
      entityType: notification.entityType,
      entityId: notification.entityId,
      metadata: notification.metadata ?? {},
    });
  }

  const payload = {
    id: updated.id,
    type: updated.type,
    location: updated.location,
    severity: updated.severity,
    status: updated.status,
    affected: updated.affected,
    issuedAt: updated.issuedAt.toISOString(),
    resolvedAt: updated.resolvedAt?.toISOString() ?? null,
    message: updated.message,
    createdById: updated.createdById,
    createdByName: null,
    createdByEmail: null,
    lat: updated.lat ?? null,
    lng: updated.lng ?? null,
  };

  emitToRoomV1("alert-updated", payload);
  res.json({ success: true, data: payload });
});

export default router;
