import {
  can,
  formatEventTime,
  parseKoreaDateTime,
  REPEATS,
  rsvpOpen,
  rsvpStatusFor,
  seatsToFill,
  seriesStarts,
  toKoreaDateTimeInput,
} from "@fluentloop/core";
import {
  changeRsvp,
  countGoing,
  type EventRow,
  findEvent,
  findNextEvent,
  insertEvents,
  listPastEvents,
  listRsvps,
  listUpcomingEvents,
  listUserRsvps,
  removeFromEvent,
  updateEvent,
  updateEventCapacity,
} from "@fluentloop/db";
import { z } from "zod";

import { getDb } from "./db";
import type { Member } from "./member";

const RULES = { statusFor: rsvpStatusFor, seatsToFill };

export const eventInputSchema = z.object({
  title: z.string().trim().min(2, "Give the event a title.").max(80, "Keep the title short."),
  topic: z.string().trim().max(120, "Keep the topic under 120 characters."),
  description: z.string().trim().max(2000, "Keep the description under 2000 characters."),
  location: z.string().trim().max(120, "Keep the place under 120 characters."),
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  startsAt: z.string().refine((value) => parseKoreaDateTime(value) !== null, "Pick a start time."),
  durationMinutes: z.number().int().min(30).max(600),
  capacity: z.number().int().min(2).max(300).nullable(),
});

export const createEventSchema = eventInputSchema.extend({
  repeat: z.enum(REPEATS),
  count: z.number().int().min(1).max(6),
});

export type EventInput = z.infer<typeof eventInputSchema>;

export type EventSummary = {
  id: string;
  title: string;
  topic: string;
  location: string;
  timeLabel: string;
  cancelled: boolean;
  capacity: number | null;
  going: number;
  myStatus: string | null;
};

export type EventPerson = { userId: string; name: string };

export type EventDetail = EventSummary & {
  description: string;
  /** Null when this event was saved before coordinates, or the place was not geocoded. */
  latitude: number | null;
  longitude: number | null;
  rsvpOpen: boolean;
  canManage: boolean;
  goingPeople: EventPerson[];
  waitlist: EventPerson[];
  form: EventInput;
};

/** Keep a pin only when both coordinates belong to a non-empty address. */
function placeCoordinates(input: EventInput): {
  latitude: number | null;
  longitude: number | null;
} {
  if (!input.location || input.latitude == null || input.longitude == null) {
    return { latitude: null, longitude: null };
  }
  return { latitude: input.latitude, longitude: input.longitude };
}

function summarize(row: EventRow, going: number, myStatus: string | null): EventSummary {
  return {
    id: row.id,
    title: row.title,
    topic: row.topic,
    location: row.location,
    timeLabel: formatEventTime(row.startsAt),
    cancelled: row.status === "cancelled",
    capacity: row.capacity,
    going,
    myStatus: myStatus === "cancelled" ? null : myStatus,
  };
}

async function summarizeAll(member: Member, rows: EventRow[]): Promise<EventSummary[]> {
  const ids = rows.map((row) => row.id);
  const [going, mine] = await Promise.all([
    countGoing(getDb(), ids),
    listUserRsvps(getDb(), member.userId, ids),
  ]);
  return rows.map((row) => summarize(row, going.get(row.id) ?? 0, mine.get(row.id) ?? null));
}

export async function loadEventLists(member: Member) {
  const now = new Date();
  const [upcoming, past] = await Promise.all([
    listUpcomingEvents(getDb(), member.groupId, now),
    listPastEvents(getDb(), member.groupId, now),
  ]);
  return {
    upcoming: await summarizeAll(member, upcoming),
    past: await summarizeAll(member, past),
  };
}

export async function loadNextEvent(member: Member): Promise<EventSummary | null> {
  const row = await findNextEvent(getDb(), member.groupId, new Date());
  if (!row) return null;
  const [summary] = await summarizeAll(member, [row]);
  return summary ?? null;
}

function nameOf(row: { displayName: string | null; name: string }): string {
  return row.displayName?.trim() || row.name;
}

export async function loadEventDetail(
  member: Member,
  eventId: string,
): Promise<EventDetail | null> {
  const row = await findEvent(getDb(), member.groupId, eventId);
  if (!row) return null;
  const rsvps = await listRsvps(getDb(), row.id);
  const goingPeople = rsvps.filter((r) => r.status === "going");
  const waitlist = rsvps.filter((r) => r.status === "waitlist");
  const mine = rsvps.find((r) => r.userId === member.userId)?.status ?? null;
  return {
    ...summarize(row, goingPeople.length, mine),
    description: row.description,
    latitude: row.latitude,
    longitude: row.longitude,
    rsvpOpen: rsvpOpen(row, new Date()),
    canManage: can(member.role, "active", "events.manage"),
    goingPeople: goingPeople.map((r) => ({ userId: r.userId, name: nameOf(r) })),
    waitlist: waitlist.map((r) => ({ userId: r.userId, name: nameOf(r) })),
    form: {
      title: row.title,
      topic: row.topic,
      description: row.description,
      location: row.location,
      latitude: row.latitude,
      longitude: row.longitude,
      startsAt: toKoreaDateTimeInput(row.startsAt),
      durationMinutes: Math.round((row.endsAt.getTime() - row.startsAt.getTime()) / 60000),
      capacity: row.capacity,
    },
  };
}

/** Creates one event or a series. Returns the first event's id. */
export async function createEvents(
  member: Member,
  input: z.infer<typeof createEventSchema>,
): Promise<string> {
  const start = parseKoreaDateTime(input.startsAt);
  if (!start) throw new Error("Pick a start time.");
  const starts = seriesStarts(start, input.repeat, input.count);
  const seriesId = starts.length > 1 ? crypto.randomUUID() : null;
  const rows = starts.map((startsAt) => ({
    id: crypto.randomUUID(),
    groupId: member.groupId,
    seriesId,
    title: input.title,
    topic: input.topic,
    description: input.description,
    location: input.location,
    ...placeCoordinates(input),
    startsAt,
    endsAt: new Date(startsAt.getTime() + input.durationMinutes * 60000),
    capacity: input.capacity,
    createdBy: member.userId,
  }));
  const first = rows[0];
  if (!first) throw new Error("Pick a start time.");
  await insertEvents(getDb(), rows);
  return first.id;
}

export async function editEvent(member: Member, eventId: string, input: EventInput) {
  const startsAt = parseKoreaDateTime(input.startsAt);
  if (!startsAt) throw new Error("Pick a start time.");
  const updated = await updateEvent(getDb(), member.groupId, eventId, {
    title: input.title,
    topic: input.topic,
    description: input.description,
    location: input.location,
    ...placeCoordinates(input),
    startsAt,
    endsAt: new Date(startsAt.getTime() + input.durationMinutes * 60000),
  });
  if (!updated) return false;
  await updateEventCapacity(
    getDb(),
    { groupId: member.groupId, eventId, capacity: input.capacity },
    RULES,
  );
  return true;
}

export async function setEventCancelled(member: Member, eventId: string, cancelled: boolean) {
  return updateEvent(getDb(), member.groupId, eventId, {
    status: cancelled ? "cancelled" : "scheduled",
  });
}

/** Errors are learner-facing copy. */
export async function rsvp(
  member: Member,
  eventId: string,
  going: boolean,
): Promise<{ ok: true; status: string } | { ok: false; status: number; error: string }> {
  const event = await findEvent(getDb(), member.groupId, eventId);
  if (!event) return { ok: false, status: 404, error: "This event no longer exists." };
  if (going && !rsvpOpen(event, new Date())) {
    return { ok: false, status: 409, error: "RSVPs are closed for this event." };
  }
  const status = await changeRsvp(
    getDb(),
    { groupId: member.groupId, eventId, userId: member.userId, going },
    RULES,
  );
  if (!status) return { ok: false, status: 404, error: "This event no longer exists." };
  if (status === "removed") {
    return { ok: false, status: 403, error: "A host removed you from this meetup." };
  }
  return { ok: true, status };
}

/** A host or cohost takes this person off the meetup. They cannot rejoin it. */
export async function removeEventPerson(
  member: Member,
  eventId: string,
  userId: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (userId === member.userId) {
    return { ok: false, status: 400, error: "You cannot remove yourself this way." };
  }
  const event = await findEvent(getDb(), member.groupId, eventId);
  if (!event) return { ok: false, status: 404, error: "This event no longer exists." };
  const removed = await removeFromEvent(
    getDb(),
    { groupId: member.groupId, eventId, userId },
    RULES,
  );
  if (!removed) return { ok: false, status: 404, error: "This event no longer exists." };
  return { ok: true };
}
