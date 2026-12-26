import { and, asc, eq, isNull } from "drizzle-orm";

import type { Database } from "./client";
import { eventComments, user } from "./schema";

export async function listEventComments(db: Database, groupId: string, eventId: string) {
  return db
    .select({
      id: eventComments.id,
      body: eventComments.body,
      createdAt: eventComments.createdAt,
      authorId: eventComments.authorId,
      authorDisplayName: user.displayName,
      authorName: user.name,
    })
    .from(eventComments)
    .leftJoin(user, eq(eventComments.authorId, user.id))
    .where(
      and(
        eq(eventComments.groupId, groupId),
        eq(eventComments.eventId, eventId),
        isNull(eventComments.deletedAt),
      ),
    )
    .orderBy(asc(eventComments.createdAt));
}

export async function insertEventComment(
  db: Database,
  row: { id: string; groupId: string; eventId: string; authorId: string; body: string },
) {
  await db.insert(eventComments).values(row);
}
