import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, notificationsTable, auditLogsTable } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/notifications", requireAuth, async (req: AuthRequest, res): Promise<void> => {
  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ message: "No user id found" });
    return;
  }

  const rows = await db
    .select()
    .from(notificationsTable)
    .where(eq(notificationsTable.recipientId, userId))
    .orderBy(desc(notificationsTable.createdAt));

  res.json({
    success: true,
    count: rows.length,
    data: rows.map((n) => ({
      id: n.id,
      type: n.type,
      entityType: n.entityType,
      entityId: n.entityId,
      isRead: n.isRead,
      readAt: n.readAt?.toISOString() ?? null,
      createdAt: n.createdAt.toISOString(),
      metadata: n.metadata ?? {},
    })),
  });
});

router.patch(
  "/notifications/:id/read",
  requireAuth,
  async (req: AuthRequest, res): Promise<void> => {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({ message: "No user id found" });
      return;
    }

    const notificationId = Number(req.params.id);
    if (!Number.isInteger(notificationId) || notificationId <= 0) {
      res.status(400).json({ message: "Invalid notification id" });
      return;
    }

    const [updated] = await db
      .update(notificationsTable)
      .set({ isRead: true, readAt: new Date() })
      .where(eq(notificationsTable.id, notificationId))
      .returning();

    // Ensure the notification belongs to the current user.
    if (!updated || updated.recipientId !== userId) {
      res.status(404).json({ message: "Notification not found" });
      return;
    }

    await db.insert(auditLogsTable).values({
      actorId: userId,
      eventType: "NOTIFICATION_READ",
      entityType: "notification",
      entityId: updated.id,
      metadata: { type: updated.type, entityType: updated.entityType, entityId: updated.entityId },
    });

    res.json({
      success: true,
      data: {
        id: updated.id,
        isRead: updated.isRead,
        readAt: updated.readAt?.toISOString() ?? null,
      },
    });
  },
);

export default router;

