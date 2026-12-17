import { and, asc, count, desc, eq, gt, gte, inArray, isNull, ne, or, sql } from "drizzle-orm";

import type { Database } from "./client";
import { chatMessages, chatReads, chatRooms, events, reports, user } from "./schema";

/** Postgres NOTIFY channel for chat. Payloads are `ChatNotice` JSON. */
export const CHAT_CHANNEL = "chat_events";

export type ChatMessage = {
  id: number;
  roomId: string;
  userId: string | null;
  /** Display name, or null when the author deleted their account. */
  author: string | null;
  /** Null when the message was deleted. */
  body: string | null;
  createdAt: string;
};

export type ChatNotice =
  | { type: "message"; roomId: string; message: ChatMessage }
  | { type: "delete"; roomId: string; id: number };

export type ChatRoomRow = typeof chatRooms.$inferSelect;

const messageColumns = {
  id: chatMessages.id,
  roomId: chatMessages.roomId,
  userId: chatMessages.userId,
  body: chatMessages.body,
  createdAt: chatMessages.createdAt,
  deletedAt: chatMessages.deletedAt,
  displayName: user.displayName,
  name: user.name,
};

type MessageRow = {
  id: number;
  roomId: string;
  userId: string | null;
  body: string;
  createdAt: Date;
  deletedAt: Date | null;
  displayName: string | null;
  name: string | null;
};

function toMessage(row: MessageRow): ChatMessage {
  return {
    id: row.id,
    roomId: row.roomId,
    userId: row.userId,
    author: row.userId ? row.displayName?.trim() || row.name : null,
    body: row.deletedAt ? null : row.body,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function ensureGroupRoom(db: Database, groupId: string): Promise<ChatRoomRow> {
  await db
    .insert(chatRooms)
    .values({ id: `group-${groupId}`, groupId, kind: "group" })
    .onConflictDoNothing();
  const rows = await db
    .select()
    .from(chatRooms)
    .where(and(eq(chatRooms.groupId, groupId), eq(chatRooms.kind, "group")))
    .limit(1);
  const room = rows[0];
  if (!room) throw new Error("Group chat room is missing.");
  return room;
}

/** Event rooms for the given events, created on first use. */
export async function ensureEventRooms(
  db: Database,
  groupId: string,
  eventIds: readonly string[],
): Promise<ChatRoomRow[]> {
  if (eventIds.length === 0) return [];
  await db
    .insert(chatRooms)
    .values(
      eventIds.map((eventId) => ({ id: `event-${eventId}`, groupId, kind: "event", eventId })),
    )
    .onConflictDoNothing();
  return db
    .select()
    .from(chatRooms)
    .where(and(eq(chatRooms.groupId, groupId), inArray(chatRooms.eventId, [...eventIds])));
}

/** A room in the group, with its event when it is an event room. */
export async function findRoom(db: Database, groupId: string, roomId: string) {
  const rows = await db
    .select({
      room: chatRooms,
      eventTitle: events.title,
      eventStartsAt: events.startsAt,
    })
    .from(chatRooms)
    .leftJoin(events, eq(chatRooms.eventId, events.id))
    .where(and(eq(chatRooms.groupId, groupId), eq(chatRooms.id, roomId)))
    .limit(1);
  return rows[0] ?? null;
}

/** Newest messages, returned oldest first for display. */
export async function listRecentMessages(db: Database, roomId: string, limit = 50) {
  const rows = await db
    .select(messageColumns)
    .from(chatMessages)
    .leftJoin(user, eq(chatMessages.userId, user.id))
    .where(eq(chatMessages.roomId, roomId))
    .orderBy(desc(chatMessages.id))
    .limit(limit);
  return rows.reverse().map(toMessage);
}

/** Messages after an id, for a client that reconnects. Deleted ones come back as deleted. */
export async function listMessagesAfter(
  db: Database,
  roomId: string,
  afterId: number,
  limit = 200,
) {
  const rows = await db
    .select(messageColumns)
    .from(chatMessages)
    .leftJoin(user, eq(chatMessages.userId, user.id))
    .where(and(eq(chatMessages.roomId, roomId), gt(chatMessages.id, afterId)))
    .orderBy(asc(chatMessages.id))
    .limit(limit);
  return rows.map(toMessage);
}

export async function findMessage(db: Database, roomId: string, id: number) {
  const rows = await db
    .select()
    .from(chatMessages)
    .where(and(eq(chatMessages.roomId, roomId), eq(chatMessages.id, id)))
    .limit(1);
  return rows[0] ?? null;
}

async function notify(tx: Pick<Database, "execute">, notice: ChatNotice) {
  await tx.execute(sql`select pg_notify(${CHAT_CHANNEL}, ${JSON.stringify(notice)})`);
}

/** Store a message and announce it to every web process in the same transaction. */
export async function insertMessage(
  db: Database,
  input: { roomId: string; userId: string; body: string },
): Promise<ChatMessage> {
  return db.transaction(async (tx) => {
    const inserted = await tx.insert(chatMessages).values(input).returning({ id: chatMessages.id });
    const id = inserted[0]?.id;
    if (id === undefined) throw new Error("Message was not stored.");
    const rows = await tx
      .select(messageColumns)
      .from(chatMessages)
      .leftJoin(user, eq(chatMessages.userId, user.id))
      .where(eq(chatMessages.id, id));
    const row = rows[0];
    if (!row) throw new Error("Message was not stored.");
    const message = toMessage(row);
    await notify(tx, { type: "message", roomId: input.roomId, message });
    return message;
  });
}

export async function deleteMessage(db: Database, roomId: string, id: number): Promise<boolean> {
  return db.transaction(async (tx) => {
    const rows = await tx
      .update(chatMessages)
      .set({ deletedAt: new Date() })
      .where(
        and(
          eq(chatMessages.roomId, roomId),
          eq(chatMessages.id, id),
          isNull(chatMessages.deletedAt),
        ),
      )
      .returning({ id: chatMessages.id });
    if (rows.length === 0) return false;
    await notify(tx, { type: "delete", roomId, id });
    return true;
  });
}

export async function countMessagesSince(db: Database, userId: string, since: Date) {
  const rows = await db
    .select({ n: count() })
    .from(chatMessages)
    .where(and(eq(chatMessages.userId, userId), gte(chatMessages.createdAt, since)));
  return rows[0]?.n ?? 0;
}

/** Never moves backwards, so an old tab can't mark fewer messages read. */
export async function markRead(db: Database, roomId: string, userId: string, lastReadId: number) {
  await db
    .insert(chatReads)
    .values({ roomId, userId, lastReadId })
    .onConflictDoUpdate({
      target: [chatReads.roomId, chatReads.userId],
      set: { lastReadId: sql`greatest(${chatReads.lastReadId}, excluded.last_read_id)` },
    });
}

/** Unread messages from other people, per room. */
export async function countUnread(db: Database, userId: string, roomIds: readonly string[]) {
  if (roomIds.length === 0) return new Map<string, number>();
  const rows = await db
    .select({ roomId: chatMessages.roomId, n: count() })
    .from(chatMessages)
    .leftJoin(
      chatReads,
      and(eq(chatReads.roomId, chatMessages.roomId), eq(chatReads.userId, userId)),
    )
    .where(
      and(
        inArray(chatMessages.roomId, [...roomIds]),
        isNull(chatMessages.deletedAt),
        or(isNull(chatMessages.userId), ne(chatMessages.userId, userId)),
        gt(chatMessages.id, sql`coalesce(${chatReads.lastReadId}, 0)`),
      ),
    )
    .groupBy(chatMessages.roomId);
  return new Map(rows.map((row) => [row.roomId, row.n]));
}

/** The latest message in each room, for the room list. */
export async function lastMessages(db: Database, roomIds: readonly string[]) {
  if (roomIds.length === 0) return new Map<string, ChatMessage>();
  const rows = await db
    .selectDistinctOn([chatMessages.roomId], messageColumns)
    .from(chatMessages)
    .leftJoin(user, eq(chatMessages.userId, user.id))
    .where(inArray(chatMessages.roomId, [...roomIds]))
    .orderBy(chatMessages.roomId, desc(chatMessages.id));
  return new Map(rows.map((row) => [row.roomId, toMessage(row)]));
}

export async function addReport(
  db: Database,
  input: {
    groupId: string;
    targetKind: string;
    targetId: string;
    reporterId: string;
    reason: string;
  },
) {
  await db
    .insert(reports)
    .values({ id: crypto.randomUUID(), ...input })
    .onConflictDoNothing();
}

/** Open reports in the group, newest first. */
export async function listOpenReports(db: Database, groupId: string, limit = 30) {
  return db
    .select()
    .from(reports)
    .where(and(eq(reports.groupId, groupId), isNull(reports.resolvedAt)))
    .orderBy(desc(reports.createdAt))
    .limit(limit);
}

export async function resolveReports(
  db: Database,
  groupId: string,
  targetKind: string,
  targetId: string,
) {
  await db
    .update(reports)
    .set({ resolvedAt: new Date() })
    .where(
      and(
        eq(reports.groupId, groupId),
        eq(reports.targetKind, targetKind),
        eq(reports.targetId, targetId),
        isNull(reports.resolvedAt),
      ),
    );
}

/** Message bodies by id within one group, for the host's report list. */
export async function findMessagesInGroup(db: Database, groupId: string, ids: readonly number[]) {
  if (ids.length === 0) return [];
  const rows = await db
    .select(messageColumns)
    .from(chatMessages)
    .innerJoin(chatRooms, eq(chatMessages.roomId, chatRooms.id))
    .leftJoin(user, eq(chatMessages.userId, user.id))
    .where(and(eq(chatRooms.groupId, groupId), inArray(chatMessages.id, [...ids])));
  return rows.map(toMessage);
}
