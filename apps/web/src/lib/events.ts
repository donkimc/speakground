import {
  can,
  canAssignEventHost,
  formatEventTime,
  handoutProblem,
  isProfileFruit,
  normalizeHandout,
  parseKoreaDateTime,
  type ProfileFruit,
  REPEATS,
  rsvpOpen,
  rsvpStatusFor,
  seatsToFill,
  seriesStarts,
  toKoreaDateTimeInput,
} from "@fluentloop/core";
import {
  addEventHost,
  changeRsvp,
  countGoing,
  deleteEvent,
  type EventRow,
  findEvent,
  findNextEvent,
  findRsvp,
  insertEvents,
  latestEventPhotoIds,
  listEventHostIds,
  listPastEvents,
  listRsvps,
  listUpcomingEvents,
  listUserRsvps,
  removeEventHost,
  removeFromEvent,
  updateEvent,
  updateEventCapacity,
} from "@fluentloop/db";
import { z } from "zod";

import { getDb } from "./db";
import type { Member } from "./member";

const RULES = { statusFor: rsvpStatusFor, seatsToFill };

const handoutField = z
  .string()
  .optional()
  .transform((value) => normalizeHandout(value ?? ""))
  .superRefine((value, ctx) => {
    const problem = handoutProblem(value);
    if (problem === "long") {
      ctx.addIssue({ code: "custom", message: "That outline is too long." });
    }
    if (problem === "binary") {
      ctx.addIssue({ code: "custom", message: "Upload a Markdown text file." });
    }
  });

export const eventInputSchema = z.object({
  title: z.string().trim().min(2, "Give the event a title.").max(80, "Keep the title short."),
  topic: z.string().trim().max(120, "Keep the topic under 120 characters."),
  description: z.string().trim().max(2000, "Keep the summary under 2000 characters."),
  handoutMd: handoutField,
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
  /** Newest meetup photo, when the host has uploaded one. */
  photoId: string | null;
};

export type EventPerson = {
  userId: string;
  name: string;
  /** Custom upload, or one of the prepared pictures. */
  picture: "custom" | ProfileFruit;
};

export type EventDetail = EventSummary & {
  description: string;
  /** Null when this event was saved before coordinates, or the place was not geocoded. */
  latitude: number | null;
  longitude: number | null;
  rsvpOpen: boolean;
  canManage: boolean;
  /** The member who created the meetup. They cannot leave it. */
  hostId: string | null;
  /** Meetup hosts, including the creator and anyone they named. Not group admins. */
  hostIds: string[];
  /** The signed-in member is a host of this meetup. */
  isEventHost: boolean;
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

function summarize(
  row: EventRow,
  going: number,
  myStatus: string | null,
  photoId: string | null,
): EventSummary {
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
    photoId,
  };
}

async function summarizeAll(member: Member, rows: EventRow[]): Promise<EventSummary[]> {
  const ids = rows.map((row) => row.id);
  const [going, mine, photos] = await Promise.all([
    countGoing(getDb(), ids),
    listUserRsvps(getDb(), member.userId, ids),
    latestEventPhotoIds(getDb(), member.groupId, ids),
  ]);
  return rows.map((row) =>
    summarize(row, going.get(row.id) ?? 0, mine.get(row.id) ?? null, photos.get(row.id) ?? null),
  );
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

function personOf(row: {
  userId: string;
  displayName: string | null;
  name: string;
  image: string | null;
  profileFruit: string | null;
}): EventPerson {
  const fruit = row.profileFruit && isProfileFruit(row.profileFruit) ? row.profileFruit : "peach";
  return {
    userId: row.userId,
    name: nameOf(row),
    picture: row.image ? "custom" : fruit,
  };
}

export async function loadEventDetail(
  member: Member,
  eventId: string,
): Promise<EventDetail | null> {
  const row = await findEvent(getDb(), member.groupId, eventId);
  if (!row) return null;
  const [rsvps, photos, hostIds] = await Promise.all([
    listRsvps(getDb(), row.id),
    latestEventPhotoIds(getDb(), member.groupId, [row.id]),
    listEventHostIds(getDb(), row.id),
  ]);
  const hosts = new Set(hostIds);
  if (row.createdBy) hosts.add(row.createdBy);
  const goingPeople = rsvps.filter((r) => r.status === "going");
  const waitlist = rsvps.filter((r) => r.status === "waitlist");
  const mine = rsvps.find((r) => r.userId === member.userId)?.status ?? null;
  return {
    ...summarize(row, goingPeople.length, mine, photos.get(row.id) ?? null),
    description: row.description,
    latitude: row.latitude,
    longitude: row.longitude,
    rsvpOpen: rsvpOpen(row, new Date()),
    canManage: can(member.role, "active", "events.manage"),
    hostId: row.createdBy,
    hostIds: [...hosts],
    isEventHost: hosts.has(member.userId),
    goingPeople: goingPeople.map(personOf),
    waitlist: waitlist.map(personOf),
    form: {
      title: row.title,
      topic: row.topic,
      description: row.description,
      handoutMd: row.handoutMd,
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
    handoutMd: input.handoutMd,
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
  for (const row of rows) {
    await addEventHost(getDb(), {
      eventId: row.id,
      userId: member.userId,
      assignedBy: member.userId,
    });
    await changeRsvp(
      getDb(),
      {
        groupId: member.groupId,
        eventId: row.id,
        userId: member.userId,
        going: true,
        attendance: "participation",
      },
      RULES,
    );
  }
  return first.id;
}

export async function editEvent(member: Member, eventId: string, input: EventInput) {
  const startsAt = parseKoreaDateTime(input.startsAt);
  if (!startsAt) throw new Error("Pick a start time.");
  const updated = await updateEvent(getDb(), member.groupId, eventId, {
    title: input.title,
    topic: input.topic,
    description: input.description,
    handoutMd: input.handoutMd,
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

/** Removes the meetup for good. RSVPs and the event chat go with it. */
export async function deleteEventPermanently(member: Member, eventId: string) {
  return deleteEvent(getDb(), member.groupId, eventId);
}

/** Errors are learner-facing copy. */
export async function rsvp(
  member: Member,
  eventId: string,
  going: boolean,
): Promise<{ ok: true; status: string } | { ok: false; status: number; error: string }> {
  const event = await findEvent(getDb(), member.groupId, eventId);
  if (!event) return { ok: false, status: 404, error: "This event no longer exists." };
  if (!going && event.createdBy === member.userId) {
    return { ok: false, status: 403, error: "The host stays on the meetup they created." };
  }
  if (!going && event.createdBy !== member.userId) {
    await removeEventHost(getDb(), eventId, member.userId);
  }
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
  if (event.createdBy === userId) {
    return { ok: false, status: 403, error: "The host stays on the meetup they created." };
  }
  const removed = await removeFromEvent(
    getDb(),
    { groupId: member.groupId, eventId, userId },
    RULES,
  );
  if (!removed) return { ok: false, status: 404, error: "This event no longer exists." };
  if (event.createdBy !== userId) await removeEventHost(getDb(), eventId, userId);
  return { ok: true };
}

/** Name a person who is going as a host of this meetup. Their group role stays the same. */
export async function assignEventHost(
  member: Member,
  eventId: string,
  userId: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const event = await findEvent(getDb(), member.groupId, eventId);
  if (!event) return { ok: false, status: 404, error: "This event no longer exists." };
  const [hostIds, rsvp] = await Promise.all([
    listEventHostIds(getDb(), eventId),
    findRsvp(getDb(), eventId, userId),
  ]);
  const hosts = new Set(hostIds);
  if (event.createdBy) hosts.add(event.createdBy);
  if (
    !canAssignEventHost({
      actorIsEventHost: hosts.has(member.userId),
      targetStatus: rsvp?.status ?? null,
      targetIsEventHost: hosts.has(userId),
    })
  ) {
    return {
      ok: false,
      status: 403,
      error: "A meetup host can name someone who is going.",
    };
  }
  await addEventHost(getDb(), { eventId, userId, assignedBy: member.userId });
  return { ok: true };
}
