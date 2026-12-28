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

/** Point an existing file at new content. False when another change happened first. */
export async function replaceEventFile(
  db: Database,
  input: {
    groupId: string;
    eventId: string;
    id: string;
    previousKey: string;
    name: string;
    contentType: string;
    byteSize: number;
    bucketKey: string;
  },
) {
  const rows = await db
    .update(eventFiles)
    .set({
      name: input.name,
      contentType: input.contentType,
      byteSize: input.byteSize,
      bucketKey: input.bucketKey,
    })
    .where(
      and(
        eq(eventFiles.groupId, input.groupId),
        eq(eventFiles.eventId, input.eventId),
        eq(eventFiles.id, input.id),
        eq(eventFiles.bucketKey, input.previousKey),
      ),
    )
    .returning({ id: eventFiles.id });
  return rows.length > 0;
}
