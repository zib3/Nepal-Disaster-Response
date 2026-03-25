import { Router, type IRouter } from "express";
import { sql, eq } from "drizzle-orm";
import { db, disastersTable, alertsTable } from "@workspace/db";
import { GetDashboardStatsResponse, GetDisastersByTypeResponse } from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";
import { requireRole } from "../middlewares/rbac";

const router: IRouter = Router();

const adminOnly = requireRole(["admin"]);

router.get("/stats/dashboard", requireAuth, adminOnly, async (_req, res): Promise<void> => {
  const activeDisastersResult = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(disastersTable);
  const activeDisastersCount = activeDisastersResult[0]?.count ?? 0;

  const affectedResult = await db
    .select({ total: sql<number>`coalesce(sum(affected), 0)::int` })
    .from(disastersTable);
  const totalAffected = affectedResult[0]?.total ?? 0;

  const alertsResult = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(alertsTable)
    .where(eq(alertsTable.status, "Active"));
  const activeAlerts = alertsResult[0]?.count ?? 0;

  function formatNumber(n: number): string {
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return n.toString();
  }

  const data = GetDashboardStatsResponse.parse({
    success: true,
    data: {
      activeDisasters: {
        value: activeDisastersCount.toString(),
        change: "+0%",
        description: "Total disaster events recorded",
      },
      peopleAffected: {
        value: formatNumber(totalAffected),
        change: "+0%",
        description: "Total people affected by disasters",
      },
      responseTeams: {
        value: activeAlerts.toString(),
        change: "+0%",
        description: "Active emergency alerts",
      },
      avgResponseTime: {
        value: "14 min",
        change: "-2 min",
        description: "Average emergency response time",
      },
    },
  });
  res.json(data);
});

router.get("/stats/disasters-by-type", requireAuth, adminOnly, async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      type: disastersTable.type,
      count: sql<number>`count(*)::int`,
      totalAffected: sql<number>`coalesce(sum(${disastersTable.affected}), 0)::int`,
    })
    .from(disastersTable)
    .groupBy(disastersTable.type)
    .orderBy(sql`count(*) desc`);

  const data = GetDisastersByTypeResponse.parse({
    success: true,
    data: rows.map((r) => ({
      type: r.type,
      count: r.count,
      totalAffected: r.totalAffected,
    })),
  });
  res.json(data);
});

export default router;
