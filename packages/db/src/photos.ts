import { and, desc, eq, inArray, isNull } from "drizzle-orm";

import type { Database } from "./client";
import { events, homeSlides, photos, user } from "./schema";

export type PhotoRow = typeof photos.$inferSelect;

const photoColumns = {
  id: photos.id,
  groupId: photos.groupId,
  eventId: photos.eventId,
  uploaderId: photos.uploaderId,
  bucketKey: photos.bucketKey,
  thumbKey: photos.thumbKey,
  width: photos.width,
  height: photos.height,
  caption: photos.caption,
  createdAt: photos.createdAt,
  uploaderDisplayName: user.displayName,
  uploaderName: user.name,
  eventTitle: events.title,
};

export async function insertPhoto(db: Database, row: typeof photos.$inferInsert) {
  await db.insert(photos).values(row);
}

/** Newest live photo for each event, when one has been uploaded. */
export async function latestEventPhotoIds(
  db: Database,
  groupId: string,
  eventIds: readonly string[],
) {
  const covers = new Map<string, string>();
  if (eventIds.length === 0) return covers;
  const rows = await db
    .select({ eventId: photos.eventId, id: photos.id })
    .from(photos)
    .where(
      and(
        eq(photos.groupId, groupId),
        isNull(photos.deletedAt),
        inArray(photos.eventId, [...eventIds]),
      ),
    )
    .orderBy(desc(photos.createdAt));
  for (const row of rows) {
    if (row.eventId && !covers.has(row.eventId)) covers.set(row.eventId, row.id);
  }
  return covers;
}

/** Live photos in the group, newest first. Optionally only one event's. */
export async function listPhotos(
  db: Database,
  groupId: string,
  eventId: string | null,
  limit = 60,
) {
  return db
    .select(photoColumns)
    .from(photos)
    .leftJoin(user, eq(photos.uploaderId, user.id))
    .leftJoin(events, eq(photos.eventId, events.id))
    .where(
      and(
        eq(photos.groupId, groupId),
        isNull(photos.deletedAt),
        eventId ? eq(photos.eventId, eventId) : undefined,
      ),
    )
    .orderBy(desc(photos.createdAt))
    .limit(limit);
}

export async function findPhoto(db: Database, groupId: string, photoId: string) {
  const rows = await db
    .select(photoColumns)
    .from(photos)
    .leftJoin(user, eq(photos.uploaderId, user.id))
    .leftJoin(events, eq(photos.eventId, events.id))
    .where(and(eq(photos.groupId, groupId), eq(photos.id, photoId), isNull(photos.deletedAt)))
    .limit(1);
  return rows[0] ?? null;
}

/** Marks the photo deleted and returns its bucket keys so the caller can remove the files. */
export async function deletePhoto(db: Database, groupId: string, photoId: string) {
  const rows = await db
    .update(photos)
    .set({ deletedAt: new Date() })
    .where(and(eq(photos.groupId, groupId), eq(photos.id, photoId), isNull(photos.deletedAt)))
    .returning({ bucketKey: photos.bucketKey, thumbKey: photos.thumbKey });
  const row = rows[0];
  if (!row) return null;
  await db
    .delete(homeSlides)
    .where(and(eq(homeSlides.groupId, groupId), eq(homeSlides.photoId, photoId)));
  return row;
}

/** Captions and uploaders by id, for the host's report list. */
export async function findPhotosInGroup(db: Database, groupId: string, ids: readonly string[]) {
  if (ids.length === 0) return [];
  return db
    .select({
      id: photos.id,
      caption: photos.caption,
      deletedAt: photos.deletedAt,
      uploaderDisplayName: user.displayName,
      uploaderName: user.name,
    })
    .from(photos)
    .leftJoin(user, eq(photos.uploaderId, user.id))
    .where(and(eq(photos.groupId, groupId), inArray(photos.id, [...ids])));
}
