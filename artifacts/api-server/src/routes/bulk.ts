import { Router, type IRouter } from "express";
import { db, alertsTable, disastersTable } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { requireRole } from "../middlewares/rbac";
import { emitToRoomV1 } from "../lib/socket";
import { auditLogsTable, notificationsTable } from "@workspace/db";

const router: IRouter = Router();

const canImport = requireRole(["admin", "responder", "coordinator"]);

function csvEscape(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[,"\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

function parseCsvSimple(csv: string): string[][] {
  // MVP CSV parser: assumes strict CSV with commas and no embedded commas in fields.
  return csv
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => line.split(",").map((cell) => cell.trim().replace(/^"|"$/g, "").replace(/""/g, '"')));
}

router.get("/bulk/alerts/export", requireAuth, async (req: AuthRequest, res): Promise<void> => {
  const rows = await db.select().from(alertsTable);

  const header = ["type", "location", "severity", "status", "affected", "issuedAt", "resolvedAt", "message", "lat", "lng"];
  const lines = [
    header.join(","),
    ...rows.map((a) =>
      [
        csvEscape(a.type),
        csvEscape(a.location),
        csvEscape(a.severity),
        csvEscape(a.status),
        csvEscape(a.affected),
        csvEscape(a.issuedAt?.toISOString?.() ?? a.issuedAt),
        csvEscape(a.resolvedAt?.toISOString?.() ?? a.resolvedAt ?? ""),
        csvEscape(a.message ?? ""),
        csvEscape(a.lat ?? ""),
        csvEscape(a.lng ?? ""),
      ].join(","),
    ),
  ];

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="alerts.csv"');
  res.status(200).send(lines.join("\n"));
});

router.post("/bulk/alerts/import", requireAuth, canImport, async (req: AuthRequest, res): Promise<void> => {
  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ message: "No user id found" });
    return;
  }

  const csv: unknown = req.body?.csv;
  if (typeof csv !== "string" || !csv.trim()) {
    res.status(400).json({ message: "Body must include { csv: string }" });
    return;
  }

  const rows = parseCsvSimple(csv);
  if (rows.length < 2) {
    res.status(400).json({ message: "CSV must include header + at least one row" });
    return;
  }

  const [header, ...dataRows] = rows;
  const idx = (name: string) => header.findIndex((h) => h.toLowerCase() === name.toLowerCase());

  const iType = idx("type");
  const iLocation = idx("location");
  const iSeverity = idx("severity");
  const iStatus = idx("status");
  const iAffected = idx("affected");
  const iIssuedAt = idx("issuedAt");
  const iResolvedAt = idx("resolvedAt");
  const iMessage = idx("message");
  const iLat = idx("lat");
  const iLng = idx("lng");

  let inserted = 0;
  for (const r of dataRows) {
    const type = iType >= 0 ? r[iType] : "";
    const location = iLocation >= 0 ? r[iLocation] : "";
    const affected = iAffected >= 0 ? Number(r[iAffected] ?? "0") : 0;
    if (!type || !location || !Number.isFinite(affected)) continue;

    const severity = iSeverity >= 0 && r[iSeverity] ? r[iSeverity] : undefined;
    const status = iStatus >= 0 && r[iStatus] ? r[iStatus] : undefined;
    const issuedAt = iIssuedAt >= 0 && r[iIssuedAt] ? new Date(r[iIssuedAt]) : null;
    const resolvedAt = iResolvedAt >= 0 && r[iResolvedAt] ? new Date(r[iResolvedAt]) : null;
    const message = iMessage >= 0 ? r[iMessage] ?? null : null;
    const lat = iLat >= 0 && r[iLat] ? Number(r[iLat]) : null;
    const lng = iLng >= 0 && r[iLng] ? Number(r[iLng]) : null;

    const [alert] = await db
      .insert(alertsTable)
      .values([
        {
          type,
          location,
          affected,
          severity: (severity ?? "Medium") as any,
          status: (status ?? "Active") as any,
          issuedAt: issuedAt ?? new Date(),
          resolvedAt,
          message: message || null,
          lat,
          lng,
          createdById: userId,
        },
      ])
      .returning();

    inserted++;

    await db.insert(auditLogsTable).values({
      actorId: userId,
      eventType: "ALERT_IMPORTED",
      entityType: "alert",
      entityId: alert.id,
      metadata: { type, location, source: "csv" },
    });

    await db.insert(notificationsTable).values({
      recipientId: userId,
      type: "alert_created",
      entityType: "alert",
      entityId: alert.id,
      metadata: { type, location },
    });

    emitToRoomV1("new-alert", {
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
    });

    // Lightweight notification event; notification center UI will consume it.
    emitToRoomV1("notification-new", {
      id: alert.id,
      type: "alert_created",
      entityType: "alert",
      entityId: alert.id,
      metadata: { type, location },
    });
  }

  res.json({ success: true, inserted });
});

router.get("/bulk/disasters/export", requireAuth, async (_req: AuthRequest, res): Promise<void> => {
  const rows = await db.select().from(disastersTable);
  const header = ["type", "location", "severity", "affected", "reportedAt", "description", "lat", "lng"];

  const lines = [
    header.join(","),
    ...rows.map((d) =>
      [
        csvEscape(d.type),
        csvEscape(d.location),
        csvEscape(d.severity),
        csvEscape(d.affected),
        csvEscape(d.reportedAt?.toISOString?.() ?? d.reportedAt),
        csvEscape(d.description ?? ""),
        csvEscape(d.lat ?? ""),
        csvEscape(d.lng ?? ""),
      ].join(","),
    ),
  ];

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="disasters.csv"');
  res.status(200).send(lines.join("\n"));
});

router.post("/bulk/disasters/import", requireAuth, canImport, async (req: AuthRequest, res): Promise<void> => {
  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ message: "No user id found" });
    return;
  }

  const csv: unknown = req.body?.csv;
  if (typeof csv !== "string" || !csv.trim()) {
    res.status(400).json({ message: "Body must include { csv: string }" });
    return;
  }

  const rows = parseCsvSimple(csv);
  if (rows.length < 2) {
    res.status(400).json({ message: "CSV must include header + at least one row" });
    return;
  }

  const [header, ...dataRows] = rows;
  const idx = (name: string) => header.findIndex((h) => h.toLowerCase() === name.toLowerCase());

  const iType = idx("type");
  const iLocation = idx("location");
  const iSeverity = idx("severity");
  const iAffected = idx("affected");
  const iReportedAt = idx("reportedAt");
  const iDescription = idx("description");
  const iLat = idx("lat");
  const iLng = idx("lng");

  let inserted = 0;
  for (const r of dataRows) {
    const type = iType >= 0 ? r[iType] : "";
    const location = iLocation >= 0 ? r[iLocation] : "";
    const affected = iAffected >= 0 ? Number(r[iAffected] ?? "0") : 0;
    if (!type || !location || !Number.isFinite(affected)) continue;

    const severity = iSeverity >= 0 && r[iSeverity] ? r[iSeverity] : undefined;
    const reportedAt = iReportedAt >= 0 && r[iReportedAt] ? new Date(r[iReportedAt]) : null;
    const description = iDescription >= 0 ? r[iDescription] ?? null : null;
    const lat = iLat >= 0 && r[iLat] ? Number(r[iLat]) : null;
    const lng = iLng >= 0 && r[iLng] ? Number(r[iLng]) : null;

    const [disaster] = await db
      .insert(disastersTable)
      .values([
        {
          type,
          location,
          affected,
          severity: (severity ?? "Medium") as any,
          reportedAt: reportedAt ?? new Date(),
          description: description || null,
          lat,
          lng,
        },
      ])
      .returning();

    inserted++;

    await db.insert(auditLogsTable).values({
      actorId: userId,
      eventType: "DISASTER_IMPORTED",
      entityType: "disaster",
      entityId: disaster.id,
      metadata: { type, location, source: "csv" },
    });

    // Notifications: for MVP, notify the importer.
    await db.insert(notificationsTable).values({
      recipientId: userId,
      type: "disaster_created",
      entityType: "disaster",
      entityId: disaster.id,
      metadata: { type, location },
    });

    emitToRoomV1("new-disaster", {
      id: disaster.id,
      type: disaster.type,
      location: disaster.location,
      severity: disaster.severity,
      affected: disaster.affected,
      reportedAt: disaster.reportedAt.toISOString(),
      description: disaster.description ?? null,
      lat: disaster.lat ?? null,
      lng: disaster.lng ?? null,
    });

    emitToRoomV1("notification-new", {
      id: disaster.id,
      type: "disaster_created",
      entityType: "disaster",
      entityId: disaster.id,
      metadata: { type, location },
    });
  }

  res.json({ success: true, inserted });
});

export default router;

