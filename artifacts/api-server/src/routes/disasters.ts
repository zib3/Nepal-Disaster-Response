import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, disastersTable } from "@workspace/db";
import {
  ListDisastersResponse,
  CreateDisasterBody,
  GetDisasterParams,
  GetDisasterResponse,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";
import { emitToRoom } from "../lib/socket";

const router: IRouter = Router();

function mapDisaster(d: typeof disastersTable.$inferSelect) {
  return {
    id: d.id,
    type: d.type,
    location: d.location,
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

router.post("/disasters", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateDisasterBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.message });
    return;
  }

  const { type, location, affected, severity, reportedAt, description } = parsed.data;

  const [disaster] = await db
    .insert(disastersTable)
    .values({
      type,
      location,
      affected,
      severity: severity ?? "Medium",
      reportedAt: reportedAt ? new Date(reportedAt as string) : new Date(),
      description: description ?? null,
    })
    .returning();

  const payload = mapDisaster(disaster);
  emitToRoom("new-disaster", payload);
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
