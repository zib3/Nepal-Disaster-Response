import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db, auditLogsTable } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { requireRole } from "../middlewares/rbac";

const router: IRouter = Router();
const adminOnly = requireRole(["admin"]);

router.get("/audit-logs", requireAuth, adminOnly, async (req: AuthRequest, res): Promise<void> => {
  const { eventType, entityType, entityId } = req.query;

  const whereClauses: any[] = [];
  if (typeof eventType === "string" && eventType.trim()) {
    whereClauses.push(eq(auditLogsTable.eventType, eventType));
  }
  if (typeof entityType === "string" && entityType.trim()) {
    whereClauses.push(eq(auditLogsTable.entityType, entityType));
  }
  if (typeof entityId === "string" && entityId.trim()) {
    const idNum = Number(entityId);
    if (Number.isInteger(idNum) && idNum > 0) {
      whereClauses.push(eq(auditLogsTable.entityId, idNum));
    }
  }

  const rows =
    whereClauses.length > 0
      ? await db
          .select()
          .from(auditLogsTable)
          .where(and(...whereClauses))
          .orderBy(desc(auditLogsTable.createdAt))
      : await db
          .select()
          .from(auditLogsTable)
          .orderBy(desc(auditLogsTable.createdAt));

  res.json({
    success: true,
    count: rows.length,
    data: rows.map((a) => ({
      id: a.id,
      actorId: a.actorId ?? null,
      eventType: a.eventType,
      entityType: a.entityType,
      entityId: a.entityId ?? null,
      metadata: a.metadata ?? {},
      createdAt: a.createdAt.toISOString(),
    })),
  });
});

export default router;

