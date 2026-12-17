import { EVENT_TIME_ZONE } from "./events";
import { type Role } from "./membership";

/** Chat rules: who may enter a room, message limits and rate limiting. */
export const CHAT_MESSAGE_MAX = 1000;
export const CHAT_RATE_LIMIT = 20;
export const CHAT_RATE_WINDOW_MS = 60_000;
/** Event rooms stay in the room list for a week after the meetup. */
export const EVENT_ROOM_DAYS_AFTER = 7;

export type RoomKind = "group" | "event" | "direct";

export const DIRECT_CHAT_STATUSES = ["pending", "accepted", "declined"] as const;
export type DirectChatStatus = (typeof DIRECT_CHAT_STATUSES)[number];

/**
 * The group room is for every active member. An event room is for people going
 * or on the waitlist, plus hosts and cohosts who run the event. A direct room
 * is checked with `canReadDirectChat`.
 */
export function canUseRoom(kind: RoomKind, role: Role, rsvpStatus: string | null): boolean {
  if (kind === "direct") return false;
  if (kind === "group") return true;
  if (role === "host" || role === "cohost") return true;
  return rsvpStatus === "going" || rsvpStatus === "waitlist";
}

/** Stable pair key so two people share one direct chat. */
export function chatPair(a: string, b: string): { low: string; high: string } | null {
  if (!a || !b || a === b) return null;
  return a < b ? { low: a, high: b } : { low: b, high: a };
}

/** A host can open a private chat without waiting for the other person. */
export function hostOpensDirectChat(role: Role): boolean {
  return role === "host";
}

/** Only the two people can read a direct chat, and only after it is accepted. */
export function canReadDirectChat(input: {
  userId: string;
  low: string;
  high: string;
  status: DirectChatStatus;
}): boolean {
  const inPair = input.userId === input.low || input.userId === input.high;
  return inPair && input.status === "accepted";
}

/** Trimmed message text, or why it can't be sent. */
export function cleanMessage(
  text: string,
): { ok: true; body: string } | { ok: false; error: string } {
  // Keep line breaks, drop other control characters.
  const body = [...text]
    .filter((char) => {
      const code = char.charCodeAt(0);
      return char === "\n" || (code > 0x1f && code !== 0x7f);
    })
    .join("")
    .trim();
  if (!body) return { ok: false, error: "Write a message first." };
  if (body.length > CHAT_MESSAGE_MAX) {
    return { ok: false, error: `Keep messages under ${CHAT_MESSAGE_MAX} characters.` };
  }
  return { ok: true, body };
}

/** True when the person already sent the limit within the window. */
export function rateLimited(sentInWindow: number): boolean {
  return sentInWindow >= CHAT_RATE_LIMIT;
}

/** Authors delete their own messages; hosts and cohosts delete any. */
export function canDeleteMessage(
  actor: { userId: string; role: Role },
  authorId: string | null,
): boolean {
  if (actor.role === "host" || actor.role === "cohost") return true;
  return authorId !== null && authorId === actor.userId;
}

/** The highest message id the client has, from `Last-Event-ID` or `?after=`. */
export function resumeAfter(...values: (string | null | undefined)[]): number {
  let best = 0;
  for (const value of values) {
    const n = Number(value);
    if (Number.isSafeInteger(n) && n > best) best = n;
  }
  return best;
}

/** "7:05 PM" for today, "Dec 12, 7:05 PM" otherwise, in Korea time. */
export function formatChatTime(date: Date, now: Date): string {
  const day = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: EVENT_TIME_ZONE }).format(d);
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: EVENT_TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  if (day(date) === day(now)) return time;
  const dayLabel = new Intl.DateTimeFormat("en-US", {
    timeZone: EVENT_TIME_ZONE,
    month: "short",
    day: "numeric",
  }).format(date);
  return `${dayLabel}, ${time}`;
}
