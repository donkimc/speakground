import { and, eq } from "drizzle-orm";

import type { Database } from "./client";
import { eventHosts } from "./schema";

export async function listEventHostIds(db: Database, eventId: string) {
  const rows = await db
    .select({ userId: eventHosts.userId })
    .from(eventHosts)
    .where(eq(eventHosts.eventId, eventId));
  return rows.map((row) => row.userId);
}

/** Name a participant as a host of this meetup. Does not change their group role. */
export async function addEventHost(
  db: Database,
  input: { eventId: string; userId: string; assignedBy: string },
) {
  const rows = await db
    .insert(eventHosts)
    .values(input)
    .onConflictDoNothing()
    .returning({ userId: eventHosts.userId });
  return rows.length > 0;
}

export async function removeEventHost(db: Database, eventId: string, userId: string) {
  await db
    .delete(eventHosts)
    .where(and(eq(eventHosts.eventId, eventId), eq(eventHosts.userId, userId)));
}
