import {
  canDeleteMessage,
  canReadDirectChat,
  canUseRoom,
  CHAT_RATE_WINDOW_MS,
  cleanMessage,
  type DirectChatStatus,
  EVENT_ROOM_DAYS_AFTER,
  formatEventTime,
  rateLimited,
  type Role,
  type RoomKind,
} from "@fluentloop/core";
import {
  addReport,
  type ChatMessage,
  type ChatRoomRow,
  countMessagesSince,
  countUnread,
  deleteMessage,
  ensureEventRooms,
  ensureGroupRoom,
  findDirectChatByRoom,
  findMembershipForUser,
  findMessage,
  findRoom,
  findRsvp,
  insertMessage,
  lastMessages,
  listDirectChats,
  listMembers,
  listRecentMessages,
  listUpcomingEvents,
  listUserRsvps,
  markRead,
} from "@fluentloop/db";

import { getDb } from "./db";
import { eventViewer, visibleEvent } from "./events";
import type { Member } from "./member";

export type RoomSummary = {
  id: string;
  kind: RoomKind;
  title: string;
  subtitle: string;
  unread: number;
  last: ChatMessage | null;
};

export type PendingChatRequest = {
  userId: string;
  name: string;
  incoming: boolean;
};

export type RoomAccess = {
  id: string;
  kind: RoomKind;
  eventId: string | null;
  title: string;
  subtitle: string;
};

type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; status: number; error: string };

function asRoomKind(kind: string): RoomKind {
  if (kind === "event" || kind === "direct") return kind;
  return "group";
}

function asDirectStatus(status: string): DirectChatStatus {
  if (status === "accepted" || status === "declined") return status;
  return "pending";
}

function personName(row: { displayName: string | null; name: string }): string {
  return row.displayName?.trim() || row.name;
}

/** The rooms this member can use: the group room and event rooms they belong to. */
export async function listRooms(member: Member): Promise<RoomSummary[]> {
  const db = getDb();
  const since = new Date(Date.now() - EVENT_ROOM_DAYS_AFTER * 24 * 60 * 60 * 1000);
  const [groupRoom, recentEvents] = await Promise.all([
    ensureGroupRoom(db, member.groupId),
    listUpcomingEvents(db, member.groupId, since, 30, eventViewer(member)),
  ]);
  const rsvps = await listUserRsvps(
    db,
    member.userId,
    recentEvents.map((event) => event.id),
  );
  const eventsInChat = recentEvents.filter((event) =>
    canUseRoom("event", member.role, rsvps.get(event.id) ?? null),
  );
  const eventRooms = await ensureEventRooms(
    db,
    member.groupId,
    eventsInChat.map((event) => event.id),
  );
  const roomByEvent = new Map(eventRooms.map((room) => [room.eventId, room]));

  const rooms: { room: ChatRoomRow; title: string; subtitle: string }[] = [
    { room: groupRoom, title: member.groupName, subtitle: "Everyone in the group" },
  ];
  for (const event of eventsInChat) {
    const room = roomByEvent.get(event.id);
    if (room) rooms.push({ room, title: event.title, subtitle: formatEventTime(event.startsAt) });
  }

  const [directs, people] = await Promise.all([
    listDirectChats(db, member.groupId, member.userId),
    listMembers(db, member.groupId, ["active"]),
  ]);
  const names = new Map(people.map((person) => [person.userId, personName(person)]));
  for (const chat of directs) {
    if (
      !canReadDirectChat({
        userId: member.userId,
        low: chat.userLow,
        high: chat.userHigh,
        status: asDirectStatus(chat.status),
      })
    ) {
      continue;
    }
    const otherId = chat.userLow === member.userId ? chat.userHigh : chat.userLow;
    rooms.push({
      room: {
        id: chat.roomId,
        groupId: chat.groupId,
        kind: "direct",
        eventId: null,
        createdAt: chat.createdAt,
      },
      title: names.get(otherId) ?? "Member",
      subtitle: "Private chat",
    });
  }

  const ids = rooms.map(({ room }) => room.id);
  const [unread, last] = await Promise.all([
    countUnread(db, member.userId, ids),
    lastMessages(db, ids),
  ]);
  return rooms.map(({ room, title, subtitle }) => ({
    id: room.id,
    kind: asRoomKind(room.kind),
    title,
    subtitle,
    unread: unread.get(room.id) ?? 0,
    last: last.get(room.id) ?? null,
  }));
}

export async function totalUnread(member: Member): Promise<number> {
  const rooms = await listRooms(member);
  return rooms.reduce((sum, room) => sum + room.unread, 0);
}

/** Private chats still waiting for someone to accept. Incoming requests come first. */
export async function listPendingChats(member: Member): Promise<PendingChatRequest[]> {
  const [chats, people] = await Promise.all([
    listDirectChats(getDb(), member.groupId, member.userId),
    listMembers(getDb(), member.groupId, ["active"]),
  ]);
  const names = new Map(people.map((person) => [person.userId, personName(person)]));
  return chats
    .filter((chat) => chat.status === "pending")
    .map((chat) => {
      const userId = chat.userLow === member.userId ? chat.userHigh : chat.userLow;
      return {
        userId,
        name: names.get(userId) ?? "Member",
        incoming: chat.requesterId !== member.userId,
      };
    })
    .sort((a, b) => Number(b.incoming) - Number(a.incoming) || a.name.localeCompare(b.name));
}

/** The event room for one event, if this member may use it. */
export async function eventRoomId(member: Member, eventId: string): Promise<string | null> {
  const rsvp = await findRsvp(getDb(), eventId, member.userId);
  if (!canUseRoom("event", member.role, rsvp?.status ?? null)) return null;
  const [room] = await ensureEventRooms(getDb(), member.groupId, [eventId]);
  return room?.id ?? null;
}

/** The room, if this person may use it right now. Used on every chat request. */
export async function roomAccess(
  person: { userId: string; groupId: string; role: Role },
  roomId: string,
): Promise<RoomAccess | null> {
  const found = await findRoom(getDb(), person.groupId, roomId);
  if (!found) return null;
  const kind = asRoomKind(found.room.kind);
  if (kind === "direct") {
    const direct = await findDirectChatByRoom(getDb(), person.groupId, roomId);
    if (
      !direct ||
      !canReadDirectChat({
        userId: person.userId,
        low: direct.userLow,
        high: direct.userHigh,
        status: asDirectStatus(direct.status),
      })
    ) {
      return null;
    }
    const otherId = direct.userLow === person.userId ? direct.userHigh : direct.userLow;
    const people = await listMembers(getDb(), person.groupId, ["active"]);
    const other = people.find((row) => row.userId === otherId);
    return {
      id: found.room.id,
      kind,
      eventId: null,
      title: other ? personName(other) : "Member",
      subtitle: "Private chat",
    };
  }
  let rsvpStatus: string | null = null;
  if (kind === "event" && found.room.eventId) {
    const event = await visibleEvent(
      { userId: person.userId, groupId: person.groupId, role: person.role },
      found.room.eventId,
    );
    if (!event) return null;
    rsvpStatus = (await findRsvp(getDb(), found.room.eventId, person.userId))?.status ?? null;
  }
  if (!canUseRoom(kind, person.role, rsvpStatus)) return null;
  return {
    id: found.room.id,
    kind,
    eventId: found.room.eventId,
    title: found.eventTitle ?? "Group chat",
    subtitle: found.eventStartsAt ? formatEventTime(found.eventStartsAt) : "Everyone in the group",
  };
}

/** Re-checked while a stream is open, so removed members stop receiving messages. */
export async function stillInRoom(member: Member, roomId: string): Promise<boolean> {
  const membership = await findMembershipForUser(getDb(), member.userId);
  if (!membership || membership.status !== "active" || membership.groupId !== member.groupId) {
    return false;
  }
  const access = await roomAccess(
    { userId: member.userId, groupId: member.groupId, role: membership.role as Role },
    roomId,
  );
  return access !== null;
}

export async function loadRoom(member: Member, roomId: string) {
  const access = await roomAccess(member, roomId);
  if (!access) return null;
  if (access.kind === "group" && access.title === "Group chat") access.title = member.groupName;
  const messages = await listRecentMessages(getDb(), roomId);
  return { access, messages };
}

export async function sendMessage(
  member: Member,
  roomId: string,
  text: string,
): Promise<ActionResult<{ message: ChatMessage }>> {
  const access = await roomAccess(member, roomId);
  if (!access) return { ok: false, status: 404, error: "You are not in this chat." };
  if (access.eventId) {
    const event = await visibleEvent(member, access.eventId);
    if (!event) return { ok: false, status: 404, error: "This event no longer exists." };
  }
  const cleaned = cleanMessage(text);
  if (!cleaned.ok) return { ok: false, status: 400, error: cleaned.error };
  const sent = await countMessagesSince(
    getDb(),
    member.userId,
    new Date(Date.now() - CHAT_RATE_WINDOW_MS),
  );
  if (rateLimited(sent)) {
    return { ok: false, status: 429, error: "You're sending messages too fast. Wait a moment." };
  }
  const message = await insertMessage(getDb(), {
    roomId,
    userId: member.userId,
    body: cleaned.body,
  });
  return { ok: true, message };
}

export async function removeMessage(
  member: Member,
  roomId: string,
  messageId: number,
): Promise<ActionResult> {
  const access = await roomAccess(member, roomId);
  if (!access) return { ok: false, status: 404, error: "You are not in this chat." };
  const message = await findMessage(getDb(), roomId, messageId);
  if (!message || message.deletedAt) {
    return { ok: false, status: 404, error: "That message is already gone." };
  }
  if (!canDeleteMessage(member, message.userId)) {
    return { ok: false, status: 403, error: "You can only delete your own messages." };
  }
  await deleteMessage(getDb(), roomId, messageId);
  return { ok: true };
}

export async function reportMessage(
  member: Member,
  roomId: string,
  messageId: number,
  reason: string,
): Promise<ActionResult> {
  const access = await roomAccess(member, roomId);
  if (!access) return { ok: false, status: 404, error: "You are not in this chat." };
  const message = await findMessage(getDb(), roomId, messageId);
  if (!message) return { ok: false, status: 404, error: "That message is already gone." };
  await addReport(getDb(), {
    groupId: member.groupId,
    targetKind: "message",
    targetId: String(messageId),
    reporterId: member.userId,
    reason,
  });
  return { ok: true };
}

export async function readUpTo(member: Member, roomId: string, lastId: number) {
  const access = await roomAccess(member, roomId);
  if (!access) return false;
  await markRead(getDb(), roomId, member.userId, lastId);
  return true;
}
