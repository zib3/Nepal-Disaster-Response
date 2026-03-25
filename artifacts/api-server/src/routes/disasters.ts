import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, disastersTable, auditLogsTable, notificationsTable } from "@workspace/db";
import {
  ListDisastersResponse,
  CreateDisasterBody,
  GetDisasterParams,
  GetDisasterResponse,
} from "@workspace/api-zod";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { emitToRoomV1 } from "../lib/socket";
import { requireRole } from "../middlewares/rbac";

const router: IRouter = Router();

const canCreateDisasters = requireRole(["admin", "responder", "coordinator"]);

function mapDisaster(d: typeof disastersTable.$inferSelect) {
  return {
    id: d.id,
    type: d.type,
    location: d.location,
    lat: d.lat ?? null,
    lng: d.lng ?? null,
    severity: d.severity,
    affected: d.affected,
    reportedAt: d.reportedAt,
    description: d.description,
  };
}

router.get("/disasters", requireAuth, async (_req, res): Promise<void> => {
  const rows = await db.select().from(disastersTable).orderBy(desc(disastersTable.reportedAt));
  const data = ListDisastersResponse.parse({
    success: true,
    count: rows.length,
    data: rows.map(mapDisaster),
  });
  res.json(data);
});

router.post("/disasters", requireAuth, canCreateDisasters, async (req: AuthRequest, res): Promise<void> => {
  const parsed = CreateDisasterBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.message });
    return;
  }

  const { type, location, affected, severity, reportedAt, description, lat, lng } = parsed.data;

  const [disaster] = await db
    .insert(disastersTable)
    .values({
      type,
      location,
      affected,
      severity: severity ?? "Medium",
      reportedAt: reportedAt ?? new Date(),
      description: description ?? null,
      lat: lat ?? null,
      lng: lng ?? null,
    })
    .returning();

  const payload = mapDisaster(disaster);

  // Audit + notification for disaster creation (MVP: notify the creator).
  if (req.userId) {
    await db.insert(auditLogsTable).values({
      actorId: req.userId,
      eventType: "DISASTER_CREATED",
      entityType: "disaster",
      entityId: disaster.id,
      metadata: { type: disaster.type, location: disaster.location },
    });

    const [notification] = await db
      .insert(notificationsTable)
      .values({
        recipientId: req.userId,
        type: "disaster_created",
        entityType: "disaster",
        entityId: disaster.id,
        metadata: { type: disaster.type, location: disaster.location },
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

  emitToRoomV1("new-disaster", {
    ...payload,
    lat: disaster.lat ?? null,
    lng: disaster.lng ?? null,
  });
  res.status(201).json({ success: true, data: payload });
});

router.get("/disasters/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetDisasterParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ message: params.error.message });
    return;
  }

  const [disaster] = await db
    .select()
    .from(disastersTable)
    .where(eq(disastersTable.id, params.data.id));

  if (!disaster) {
    res.status(404).json({ success: false, message: "Disaster not found" });
    return;
  }

  const data = GetDisasterResponse.parse({ success: true, data: mapDisaster(disaster) });
  res.json(data);
});

export default router;
