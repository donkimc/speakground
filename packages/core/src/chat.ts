import { EVENT_TIME_ZONE } from "./events";
import { type Role } from "./membership";

/** Chat rules: who may enter a room, message limits and rate limiting. */
export const CHAT_MESSAGE_MAX = 1000;
export const CHAT_RATE_LIMIT = 20;
export const CHAT_RATE_WINDOW_MS = 60_000;
/** Event rooms stay in the room list for a week after the meetup. */
export const EVENT_ROOM_DAYS_AFTER = 7;

export type RoomKind = "group" | "event";

/**
 * The group room is for every active member. An event room is for people going
 * or on the waitlist, plus hosts and cohosts who run the event.
 */
export function canUseRoom(kind: RoomKind, role: Role, rsvpStatus: string | null): boolean {
  if (kind === "group") return true;
  if (role === "host" || role === "cohost") return true;
  return rsvpStatus === "going" || rsvpStatus === "waitlist";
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
