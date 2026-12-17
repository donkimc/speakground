import { chatPair, hostOpensDirectChat, type Role } from "@fluentloop/core";
import {
  findDirectChat,
  insertDirectChat,
  listDirectChats,
  listMembers,
  setDirectChatStatus,
} from "@fluentloop/db";

import { getDb } from "./db";
import type { Member } from "./member";

type Result<T> = ({ ok: true } & T) | { ok: false; status: number; error: string };

function otherId(low: string, high: string, userId: string): string {
  return userId === low ? high : low;
}

/** Ask for a private chat, or open one immediately when the actor is a host. */
export async function requestDirectChat(
  member: Member,
  targetUserId: string,
): Promise<Result<{ roomId: string | null; state: "accepted" | "pending" }>> {
  const pair = chatPair(member.userId, targetUserId);
  if (!pair) return { ok: false, status: 400, error: "Choose another member." };

  const people = await listMembers(getDb(), member.groupId, ["active"]);
  const target = people.find((person) => person.userId === targetUserId);
  if (!target) return { ok: false, status: 404, error: "That member is not in the group." };

  const status = hostOpensDirectChat(member.role) ? "accepted" : "pending";

  const existing = await findDirectChat(getDb(), member.groupId, pair.low, pair.high);
  if (!existing) {
    const roomId = crypto.randomUUID();
    await insertDirectChat(getDb(), {
      id: crypto.randomUUID(),
      groupId: member.groupId,
      roomId,
      userLow: pair.low,
      userHigh: pair.high,
      requesterId: member.userId,
      status,
    });
    return { ok: true, roomId: status === "accepted" ? roomId : null, state: status };
  }

  if (existing.status === "accepted") {
    return { ok: true, roomId: existing.roomId, state: "accepted" };
  }

  const theyAskedMe = existing.requesterId !== member.userId && existing.status === "pending";
  const next = hostOpensDirectChat(member.role) || theyAskedMe ? "accepted" : "pending";
  await setDirectChatStatus(getDb(), {
    id: existing.id,
    groupId: member.groupId,
    status: next,
    requesterId: next === "pending" ? member.userId : existing.requesterId,
  });
  return {
    ok: true,
    roomId: next === "accepted" ? existing.roomId : null,
    state: next,
  };
}

/** Accept or decline a private chat someone asked you to join. */
export async function respondDirectChat(
  member: Member,
  targetUserId: string,
  accept: boolean,
): Promise<Result<{ roomId: string | null }>> {
  const pair = chatPair(member.userId, targetUserId);
  if (!pair) return { ok: false, status: 400, error: "Choose another member." };
  const existing = await findDirectChat(getDb(), member.groupId, pair.low, pair.high);
  if (!existing || existing.status === "declined") {
    return { ok: false, status: 404, error: "That chat request is no longer open." };
  }
  if (existing.requesterId === member.userId) {
    return { ok: false, status: 403, error: "Wait for them to accept." };
  }
  const status = accept ? "accepted" : "declined";
  await setDirectChatStatus(getDb(), { id: existing.id, groupId: member.groupId, status });
  return { ok: true, roomId: accept ? existing.roomId : null };
}

export type DirectChatListItem = {
  userId: string;
  name: string;
  incoming: boolean;
  status: "pending" | "accepted" | "declined";
};

export async function directChatDirectory(member: Member): Promise<{
  members: { userId: string; name: string }[];
  requests: DirectChatListItem[];
  host: boolean;
}> {
  const [people, chats] = await Promise.all([
    listMembers(getDb(), member.groupId, ["active"]),
    listDirectChats(getDb(), member.groupId, member.userId),
  ]);
  const names = new Map(
    people.map((person) => [person.userId, person.displayName?.trim() || person.name]),
  );
  return {
    host: hostOpensDirectChat(member.role),
    members: people
      .filter((person) => person.userId !== member.userId)
      .map((person) => ({ userId: person.userId, name: names.get(person.userId) ?? "Member" })),
    requests: chats
      .filter((chat) => chat.status === "pending")
      .map((chat) => {
        const userId = otherId(chat.userLow, chat.userHigh, member.userId);
        return {
          userId,
          name: names.get(userId) ?? "Member",
          incoming: chat.requesterId !== member.userId,
          status: "pending" as const,
        };
      }),
  };
}

export function isRole(value: string): value is Role {
  return value === "host" || value === "cohost" || value === "member";
}
