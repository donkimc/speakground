import { and, desc, eq } from "drizzle-orm";

import type { Database } from "./client";
import { attendance, events, user } from "./schema";

/** Record attendance once. Returns false if the person was already checked in. */
export async function checkIn(
  db: Database,
  input: { eventId: string; userId: string; method: "qr" | "manual" },
): Promise<boolean> {
  const rows = await db
    .insert(attendance)
    .values(input)
    .onConflictDoNothing()
    .returning({ userId: attendance.userId });
  return rows.length > 0;
}

export async function removeAttendance(db: Database, eventId: string, userId: string) {
  await db
    .delete(attendance)
    .where(and(eq(attendance.eventId, eventId), eq(attendance.userId, userId)));
}

export async function listAttendance(db: Database, eventId: string) {
  return db
    .select({
      userId: attendance.userId,
      method: attendance.method,
      checkedInAt: attendance.checkedInAt,
      displayName: user.displayName,
      name: user.name,
    })
    .from(attendance)
    .innerJoin(user, eq(attendance.userId, user.id))
    .where(eq(attendance.eventId, eventId))
    .orderBy(attendance.checkedInAt);
}

/** Meetups this person attended in the group, newest first. */
export async function listUserAttendance(db: Database, groupId: string, userId: string) {
  return db
    .select({
      eventId: events.id,
      title: events.title,
      topic: events.topic,
      startsAt: events.startsAt,
    })
    .from(attendance)
    .innerJoin(events, eq(attendance.eventId, events.id))
    .where(and(eq(attendance.userId, userId), eq(events.groupId, groupId)))
    .orderBy(desc(events.startsAt));
}
