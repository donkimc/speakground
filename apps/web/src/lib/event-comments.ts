import { formatChatTime } from "@fluentloop/core";
import { listEventComments } from "@fluentloop/db";

import { getDb } from "./db";
import type { Member } from "./member";

export type EventCommentView = {
  id: string;
  body: string;
  author: string;
  time: string;
};

export async function loadEventComments(
  member: Member,
  eventId: string,
): Promise<EventCommentView[]> {
  const rows = await listEventComments(getDb(), member.groupId, eventId);
  return rows.map((row) => ({
    id: row.id,
    body: row.body,
    author: row.authorDisplayName?.trim() || row.authorName || "Deleted member",
    time: formatChatTime(row.createdAt, new Date()),
  }));
}
