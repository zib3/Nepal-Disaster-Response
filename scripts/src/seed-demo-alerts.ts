import { and, eq, like, or } from "drizzle-orm";
import { db, usersTable, alertsTable } from "@workspace/db";

const SEED_PREFIX = "SEED_DEMO:";

function pickActorQuery() {
  // Prefer roles that can create alerts.
  return or(
    eq(usersTable.role, "admin"),
    eq(usersTable.role, "responder"),
    eq(usersTable.role, "coordinator"),
    eq(usersTable.role, "viewer"),
  );
}

async function main() {
  const actorCandidates = await db
    .select()
    .from(usersTable)
    .where(pickActorQuery())
    .orderBy(usersTable.role)
    .limit(1);

  const actor = actorCandidates[0];
  if (!actor) {
    throw new Error("No users found in DB. Run user seeding / create users first.");
  }

  // Remove only alerts created by this demo seeder.
  await db
    .delete(alertsTable)
    .where(like(alertsTable.message, `${SEED_PREFIX}%`));

  const now = new Date();
  const alertsToInsert = [
    {
      type: "Flood",
      location: "Kathmandu Valley",
      lat: 27.7172,
      lng: 85.3240,
      severity: "High",
      status: "Active",
      affected: 12000,
      issuedAt: now,
      resolvedAt: null,
      message: `${SEED_PREFIX}Flood demo alert`,
      createdById: actor.id,
    },
    {
      type: "Landslide",
      location: "Dolakha",
      lat: 27.95,
      lng: 86.05,
      severity: "Medium",
      status: "Monitoring",
      affected: 500,
      issuedAt: now,
      resolvedAt: null,
      message: `${SEED_PREFIX}Landslide demo alert`,
      createdById: actor.id,
    },
    {
      type: "Earthquake",
      location: "Gorkha",
      lat: 28.084,
      lng: 84.685,
      severity: "Critical",
      status: "Advisory",
      affected: 2200,
      issuedAt: now,
      resolvedAt: null,
      message: `${SEED_PREFIX}Earthquake demo alert`,
      createdById: actor.id,
    },
  ] as const;

  const inserted = await db
    .insert(alertsTable)
    .values(alertsToInsert as any)
    .returning();

  // eslint-disable-next-line no-console
  console.log(`Seeded ${inserted.length} demo alerts.`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exit(1);
  });

