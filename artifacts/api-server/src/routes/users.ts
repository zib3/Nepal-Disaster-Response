import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { ListUsersResponse, GetUserResponse, GetUserParams } from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";
import { requireRole } from "../middlewares/rbac";

const router: IRouter = Router();

const adminOnly = requireRole(["admin"]);

function mapUser(user: typeof usersTable.$inferSelect) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    organization: user.organization,
    phone: user.phone,
    isActive: user.isActive,
    lastLogin: user.lastLogin ?? null,
    createdAt: user.createdAt,
  };
}

router.get("/users", requireAuth, adminOnly, async (_req, res): Promise<void> => {
  const users = await db.select().from(usersTable).orderBy(usersTable.createdAt);
  const data = ListUsersResponse.parse({
    success: true,
    count: users.length,
    data: users.map(mapUser),
  });
  res.json(data);
});

router.get("/users/:id", requireAuth, adminOnly, async (req, res): Promise<void> => {
  const params = GetUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ message: params.error.message });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, params.data.id));
  if (!user) {
    res.status(404).json({ success: false, message: "User not found" });
    return;
  }

  const data = GetUserResponse.parse({ success: true, data: mapUser(user) });
  res.json(data);
});

export default router;
