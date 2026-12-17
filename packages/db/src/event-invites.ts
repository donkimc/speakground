import { and, asc, eq } from "drizzle-orm";

import type { Database } from "./client";
import { eventInvites, user } from "./schema";

export async function isEventInvitee(db: Database, eventId: string, userId: string) {
  const rows = await db
    .select({ userId: eventInvites.userId })
    .from(eventInvites)
    .where(and(eq(eventInvites.eventId, eventId), eq(eventInvites.userId, userId)))
    .limit(1);
  return rows.length > 0;
}

export async function listEventInvites(db: Database, eventId: string) {
  return db
    .select({
      userId: eventInvites.userId,
      displayName: user.displayName,
      name: user.name,
    })
    .from(eventInvites)
    .innerJoin(user, eq(eventInvites.userId, user.id))
    .where(eq(eventInvites.eventId, eventId))
    .orderBy(asc(eventInvites.createdAt));
}

/** Invite one member. Returns false when they were already invited. */
export async function insertEventInvite(
  db: Database,
  input: { eventId: string; userId: string; invitedBy: string },
) {
  const rows = await db
    .insert(eventInvites)
    .values(input)
    .onConflictDoNothing()
    .returning({ userId: eventInvites.userId });
  return rows.length > 0;
}
