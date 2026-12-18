import { and, asc, eq } from "drizzle-orm";

import type { Database } from "./client";
import { eventFiles } from "./schema";

export type EventFileRow = typeof eventFiles.$inferSelect;

export async function listEventFiles(db: Database, groupId: string, eventId: string) {
  return db
    .select()
    .from(eventFiles)
    .where(and(eq(eventFiles.groupId, groupId), eq(eventFiles.eventId, eventId)))
    .orderBy(asc(eventFiles.createdAt));
}

export async function insertEventFile(db: Database, row: typeof eventFiles.$inferInsert) {
  await db.insert(eventFiles).values(row);
}

export async function findEventFile(
  db: Database,
  groupId: string,
  eventId: string,
  fileId: string,
) {
  const rows = await db
    .select()
    .from(eventFiles)
    .where(
      and(
        eq(eventFiles.groupId, groupId),
        eq(eventFiles.eventId, eventId),
        eq(eventFiles.id, fileId),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}
