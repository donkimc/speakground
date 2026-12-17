import { and, eq, or } from "drizzle-orm";

import type { Database } from "./client";
import { chatRooms, directChats } from "./schema";

export type DirectChatRow = typeof directChats.$inferSelect;

export async function findDirectChat(
  db: Database,
  groupId: string,
  low: string,
  high: string,
): Promise<DirectChatRow | null> {
  const rows = await db
    .select()
    .from(directChats)
    .where(
      and(
        eq(directChats.groupId, groupId),
        eq(directChats.userLow, low),
        eq(directChats.userHigh, high),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function findDirectChatByRoom(
  db: Database,
  groupId: string,
  roomId: string,
): Promise<DirectChatRow | null> {
  const rows = await db
    .select()
    .from(directChats)
    .where(and(eq(directChats.groupId, groupId), eq(directChats.roomId, roomId)))
    .limit(1);
  return rows[0] ?? null;
}

/** Private chats this person asked for or was asked to join. */
export async function listDirectChats(db: Database, groupId: string, userId: string) {
  return db
    .select()
    .from(directChats)
    .where(
      and(
        eq(directChats.groupId, groupId),
        or(eq(directChats.userLow, userId), eq(directChats.userHigh, userId)),
      ),
    );
}

export async function insertDirectChat(
  db: Database,
  input: {
    id: string;
    groupId: string;
    roomId: string;
    userLow: string;
    userHigh: string;
    requesterId: string;
    status: string;
  },
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.insert(chatRooms).values({
      id: input.roomId,
      groupId: input.groupId,
      kind: "direct",
    });
    await tx.insert(directChats).values({
      id: input.id,
      groupId: input.groupId,
      roomId: input.roomId,
      userLow: input.userLow,
      userHigh: input.userHigh,
      requesterId: input.requesterId,
      status: input.status,
    });
  });
}

export async function setDirectChatStatus(
  db: Database,
  input: { id: string; groupId: string; status: string; requesterId?: string },
): Promise<boolean> {
  const rows = await db
    .update(directChats)
    .set({
      status: input.status,
      ...(input.requesterId ? { requesterId: input.requesterId } : {}),
    })
    .where(and(eq(directChats.id, input.id), eq(directChats.groupId, input.groupId)))
    .returning({ id: directChats.id });
  return rows.length > 0;
}
