import { and, asc, eq, isNull } from "drizzle-orm";

import type { Database } from "./client";
import { photoComments, user } from "./schema";

export async function listPhotoComments(db: Database, groupId: string, photoId: string) {
  return db
    .select({
      id: photoComments.id,
      body: photoComments.body,
      createdAt: photoComments.createdAt,
      authorId: photoComments.authorId,
      authorDisplayName: user.displayName,
      authorName: user.name,
    })
    .from(photoComments)
    .leftJoin(user, eq(photoComments.authorId, user.id))
    .where(
      and(
        eq(photoComments.groupId, groupId),
        eq(photoComments.photoId, photoId),
        isNull(photoComments.deletedAt),
      ),
    )
    .orderBy(asc(photoComments.createdAt));
}

export async function insertPhotoComment(
  db: Database,
  row: { id: string; groupId: string; photoId: string; authorId: string; body: string },
) {
  await db.insert(photoComments).values(row);
}
