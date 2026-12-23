import { formatChatTime } from "@fluentloop/core";
import { listPhotoComments } from "@fluentloop/db";

import { getDb } from "./db";
import type { Member } from "./member";

export type PhotoCommentView = {
  id: string;
  body: string;
  author: string;
  time: string;
};

export async function loadPhotoComments(
  member: Member,
  photoId: string,
): Promise<PhotoCommentView[]> {
  const rows = await listPhotoComments(getDb(), member.groupId, photoId);
  return rows.map((row) => ({
    id: row.id,
    body: row.body,
    author: row.authorDisplayName?.trim() || row.authorName || "Deleted member",
    time: formatChatTime(row.createdAt, new Date()),
  }));
}
