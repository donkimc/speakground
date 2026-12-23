import { handoutProblem } from "./handout";

/**
 * Meetup events: recurring dates, RSVP capacity and Korea-time formatting.
 * Korea has no daylight saving time, so a fixed +09:00 offset is exact.
 */
export const EVENT_TIME_ZONE = "Asia/Seoul";
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

export const REPEATS = ["once", "weekly", "biweekly", "monthly"] as const;
export type Repeat = (typeof REPEATS)[number];

/** Karrot creates at most 6 events of a series at once; so do we. */
export const MAX_SERIES_EVENTS = 6;

export const RSVP_STATUSES = ["going", "waitlist", "cancelled"] as const;
export type RsvpStatus = (typeof RSVP_STATUSES)[number];

/** Public meetups are listed for every member. Private meetups are invitation only. */
export const EVENT_VISIBILITIES = ["public", "private"] as const;
export type EventVisibility = (typeof EVENT_VISIBILITIES)[number];

/** In person uses a place. Online uses a meeting link. */
export const MEETUP_FORMATS = ["in_person", "online"] as const;
export type MeetupFormat = (typeof MEETUP_FORMATS)[number];

/** Participation is the live meetup. Audit is studying the topic without a live seat. */
export const ATTENDANCES = ["participation", "audit"] as const;
export type Attendance = (typeof ATTENDANCES)[number];

export function isAttendance(value: string): value is Attendance {
  return (ATTENDANCES as readonly string[]).includes(value);
}

/**
 * An event host may name someone who is going as another host of that meetup.
 * This does not make them a group admin.
 */
export function canAssignEventHost(input: {
  actorIsEventHost: boolean;
  targetStatus: string | null;
  targetIsEventHost: boolean;
}): boolean {
  return input.actorIsEventHost && input.targetStatus === "going" && !input.targetIsEventHost;
}

/** Private meetups are visible to hosts and to people the host invited. */
export function canSeeEvent(input: {
  visibility: string;
  canManage: boolean;
  invited: boolean;
}): boolean {
  if (input.visibility !== "private") return true;
  return input.canManage || input.invited;
}

/** Zero seats means that way of joining is closed. Null means no limit. */
export function seatsOpen(capacity: number | null): boolean {
  return capacity !== 0;
}

/**
 * Participation seats taken. Audit RSVPs study without a live seat, so they
 * do not count against event capacity.
 */
export function participationSeatCount(people: readonly { attendance: string }[]): number {
  return people.filter((person) => person.attendance !== "audit").length;
}

const MEETING_URL_MAX = 500;

/** An http(s) meeting link, or null when the text is not one. */
export function normalizeMeetingUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MEETING_URL_MAX) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  return url.toString();
}

/** A problem with the meeting link or the uploaded handout. Null means the meetup can be saved. */
export function meetupFieldProblem(input: {
  format: string;
  meetingUrl: string;
  handoutMd: string;
}): "meeting" | "handout-long" | "handout-binary" | null {
  if (input.format === "online" && !normalizeMeetingUrl(input.meetingUrl)) return "meeting";
  const handout = handoutProblem(input.handoutMd);
  if (handout === "long") return "handout-long";
  if (handout === "binary") return "handout-binary";
  return null;
}

/** Parse a `datetime-local` value ("2026-12-20T19:00") as Korea time. */
export function parseKoreaDateTime(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [, y, mo, d, h, mi] = match.map(Number) as [number, number, number, number, number, number];
  const utc = Date.UTC(y, mo - 1, d, h, mi) - KST_OFFSET_MS;
  const date = new Date(utc);
  // Reject overflow such as 2026-02-31.
  if (toKoreaDateTimeInput(date) !== value) return null;
  return date;
}

/** The `datetime-local` value for a moment, in Korea time. */
export function toKoreaDateTimeInput(date: Date): string {
  return new Date(date.getTime() + KST_OFFSET_MS).toISOString().slice(0, 16);
}

/** Start times for a series. Monthly keeps the day of month, clamped to short months. */
export function seriesStarts(first: Date, repeat: Repeat, count: number): Date[] {
  const total = repeat === "once" ? 1 : Math.max(1, Math.min(MAX_SERIES_EVENTS, Math.floor(count)));
  const starts: Date[] = [];
  for (let i = 0; i < total; i += 1) {
    if (repeat === "monthly") {
      const local = new Date(first.getTime() + KST_OFFSET_MS);
      const year = local.getUTCFullYear();
      const month = local.getUTCMonth() + i;
      const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
      const day = Math.min(local.getUTCDate(), lastDay);
      const utc =
        Date.UTC(year, month, day, local.getUTCHours(), local.getUTCMinutes()) - KST_OFFSET_MS;
      starts.push(new Date(utc));
    } else {
      const days = repeat === "biweekly" ? 14 : 7;
      starts.push(new Date(first.getTime() + i * days * 24 * 60 * 60 * 1000));
    }
  }
  return starts;
}

/** A new RSVP goes on the waitlist once every seat is taken. Null capacity means no limit. */
export function rsvpStatusFor(capacity: number | null, goingCount: number): "going" | "waitlist" {
  if (capacity === null) return "going";
  return goingCount < capacity ? "going" : "waitlist";
}

/** How many people move from the waitlist after a change in capacity or a cancellation. */
export function seatsToFill(capacity: number | null, goingCount: number, waiting: number): number {
  if (waiting <= 0) return 0;
  if (capacity === null) return waiting;
  return Math.max(0, Math.min(waiting, capacity - goingCount));
}

/** Members can RSVP until the event ends, unless it was cancelled. */
export function rsvpOpen(event: { status: string; endsAt: Date }, now: Date): boolean {
  return event.status === "scheduled" && now.getTime() < event.endsAt.getTime();
}

/** "Sat, Dec 20 · 7:00 PM" in Korea time. */
export function formatEventTime(date: Date): string {
  const day = new Intl.DateTimeFormat("en-US", {
    timeZone: EVENT_TIME_ZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date);
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: EVENT_TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  return `${day} · ${time}`;
}
