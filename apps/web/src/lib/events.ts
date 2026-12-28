import {
  type Attendance,
  can,
  canAssignEventHost,
  canSeeEvent,
  EVENT_VISIBILITIES,
  type EventVisibility,
  formatEventTime,
  handoutProblem,
  isProfileFruit,
  koreaDay,
  MEETUP_FORMATS,
  type MeetupFormat,
  normalizeHandout,
  normalizeMeetingUrl,
  parseKoreaDateTime,
  participationSeatCount,
  type ProfileFruit,
  REPEATS,
  rsvpOpen,
  rsvpStatusFor,
  seatsOpen,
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
  findMembership,
  findNextEvent,
  findRsvp,
  insertEventInvite,
  insertEvents,
  isEventInvitee,
  latestEventPhotoIds,
  listEventHostIds,
  listEventInvites,
  listMembers,
  listPastEvents,
  listRsvps,
  listUpcomingEvents,
  listUserRsvpDetails,
  listUserRsvps,
  listVisibleEvents,
  loadEventEngagement,
  recordEventVisit,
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

export const eventInputSchema = z
  .object({
    title: z.string().trim().min(2, "Give the event a title.").max(80, "Keep the title short."),
    topic: z.string().trim().max(120, "Keep the topic under 120 characters."),
    description: z.string().trim().max(2000, "Keep the summary under 2000 characters."),
    handoutMd: handoutField,
    format: z.enum(MEETUP_FORMATS),
    visibility: z.enum(EVENT_VISIBILITIES),
    meetingUrl: z.string().trim().max(500, "Keep the meeting link shorter."),
    location: z.string().trim().max(120, "Keep the place under 120 characters."),
    latitude: z.number().min(-90).max(90).nullable(),
    longitude: z.number().min(-180).max(180).nullable(),
    startsAt: z
      .string()
      .refine((value) => parseKoreaDateTime(value) !== null, "Pick a start time."),
    durationMinutes: z.number().int().min(30).max(600),
    capacity: z.number().int().min(2).max(300).nullable(),
    /** Null means no limit. 0 means audit is closed. */
    auditCapacity: z.number().int().min(0).max(300).nullable(),
  })
  .superRefine((input, ctx) => {
    if (input.format === "online" && !normalizeMeetingUrl(input.meetingUrl)) {
      ctx.addIssue({ code: "custom", path: ["meetingUrl"], message: "Add an https meeting link." });
    }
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
  /** Participation seats taken. Audit RSVPs are not included. */
  going: number;
  myStatus: string | null;
  visibility: EventVisibility;
  /** Newest meetup photo, when the host has uploaded one. */
  photoId: string | null;
  visitCount: number;
  likeCount: number;
};

export type EventPerson = {
  userId: string;
  name: string;
  /** Custom upload, or one of the prepared pictures. */
  picture: "custom" | ProfileFruit;
  attendance: Attendance;
};

export type EventDetail = EventSummary & {
  liked: boolean;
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
  format: MeetupFormat;
  visibility: EventVisibility;
  meetingUrl: string;
  invites: { userId: string; name: string }[];
  inviteChoices: { userId: string; name: string }[];
  /** Null means no limit. 0 means audit is closed. */
  auditCapacity: number | null;
  /** How the signed-in member is joining, when they have an RSVP. */
  myAttendance: Attendance | null;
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

/** Online meetups keep the call link. In-person meetups keep the place. */
function savedPlace(input: EventInput): {
  meetingUrl: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
} {
  if (input.format === "online") {
    return {
      meetingUrl: normalizeMeetingUrl(input.meetingUrl) ?? "",
      location: "",
      latitude: null,
      longitude: null,
    };
  }
  return { meetingUrl: "", location: input.location, ...placeCoordinates(input) };
}

function summarize(
  row: EventRow,
  going: number,
  myStatus: string | null,
  photoId: string | null,
  visitCount: number,
  likeCount: number,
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
    visibility: row.visibility === "private" ? "private" : "public",
    photoId,
    visitCount,
    likeCount,
  };
}

async function summarizeAll(member: Member, rows: EventRow[]): Promise<EventSummary[]> {
  const ids = rows.map((row) => row.id);
  const [going, mine, photos, engagement] = await Promise.all([
    countGoing(getDb(), ids),
    listUserRsvps(getDb(), member.userId, ids),
    latestEventPhotoIds(getDb(), member.groupId, ids),
    loadEventEngagement(getDb(), member.groupId, ids, member.userId),
  ]);
  return rows.map((row) => {
    const counts = engagement.get(row.id);
    return summarize(
      row,
      going.get(row.id) ?? 0,
      mine.get(row.id) ?? null,
      photos.get(row.id) ?? null,
      counts?.visitCount ?? 0,
      counts?.likeCount ?? 0,
    );
  });
}

export function eventViewer(member: Member) {
  return {
    userId: member.userId,
    includePrivate: can(member.role, "active", "events.manage"),
  };
}

export async function memberCanSeeEvent(
  member: Pick<Member, "userId" | "role" | "groupId">,
  event: { id: string; visibility: string },
): Promise<boolean> {
  const invited =
    event.visibility === "private" ? await isEventInvitee(getDb(), event.id, member.userId) : false;
  return canSeeEvent({
    visibility: event.visibility,
    canManage: can(member.role, "active", "events.manage"),
    invited,
  });
}

export async function visibleEvent(
  member: Pick<Member, "userId" | "role" | "groupId">,
  eventId: string,
) {
  const event = await findEvent(getDb(), member.groupId, eventId);
  if (!event) return null;
  return (await memberCanSeeEvent(member, event)) ? event : null;
}

export async function loadScheduleEvents(member: Member) {
  const rows = await listVisibleEvents(getDb(), member.groupId, eventViewer(member));
  const rsvps = await listUserRsvpDetails(
    getDb(),
    member.userId,
    rows.map((row) => row.id),
  );
  return rows.map((row) => ({
    id: row.id,
    date: koreaDay(row.startsAt),
    title: row.title,
    topic: row.topic,
    timeLabel: formatEventTime(row.startsAt),
    cancelled: row.status === "cancelled",
    going: rsvps.get(row.id)?.status === "going",
  }));
}

export async function loadEventLists(member: Member) {
  const now = new Date();
  const viewer = eventViewer(member);
  const [upcoming, past] = await Promise.all([
    listUpcomingEvents(getDb(), member.groupId, now, 20, viewer),
    listPastEvents(getDb(), member.groupId, now, 10, viewer),
  ]);
  return {
    upcoming: await summarizeAll(member, upcoming),
    past: await summarizeAll(member, past),
  };
}

/** Event rows with seat counts and no member details. */
export async function loadEventRows(member: Member, when: "upcoming" | "past", limit: number) {
  const list = when === "past" ? listPastEvents : listUpcomingEvents;
  const rows = await list(getDb(), member.groupId, new Date(), limit, eventViewer(member));
  const going = await countGoing(
    getDb(),
    rows.map((row) => row.id),
  );
  return rows.map((row) => ({ row, going: going.get(row.id) ?? 0 }));
}

export async function saveEventHandout(member: Member, eventId: string, handout: string) {
  const parsed = handoutField.safeParse(handout);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Check the handout." };
  }
  const saved = await updateEvent(getDb(), member.groupId, eventId, { handoutMd: parsed.data });
  if (!saved) return { ok: false as const, error: "This event no longer exists." };
  return { ok: true as const, length: parsed.data.length };
}

export async function loadNextEvent(member: Member): Promise<EventSummary | null> {
  const row = await findNextEvent(getDb(), member.groupId, new Date(), eventViewer(member));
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
  attendance: string;
}): EventPerson {
  const fruit = row.profileFruit && isProfileFruit(row.profileFruit) ? row.profileFruit : "peach";
  return {
    userId: row.userId,
    name: nameOf(row),
    picture: row.image ? "custom" : fruit,
    attendance: row.attendance === "audit" ? "audit" : "participation",
  };
}

export async function loadEventDetail(
  member: Member,
  eventId: string,
  options?: { recordVisit?: boolean },
): Promise<EventDetail | null> {
  const row = await visibleEvent(member, eventId);
  if (!row) return null;
  if (options?.recordVisit) {
    await recordEventVisit(getDb(), {
      groupId: member.groupId,
      eventId: row.id,
      userId: member.userId,
    });
  }
  const canManage = can(member.role, "active", "events.manage");
  const [rsvps, photos, hostIds, invites, members, engagement] = await Promise.all([
    listRsvps(getDb(), row.id),
    latestEventPhotoIds(getDb(), member.groupId, [row.id]),
    listEventHostIds(getDb(), row.id),
    row.visibility === "private" && canManage ? listEventInvites(getDb(), row.id) : [],
    row.visibility === "private" && canManage
      ? listMembers(getDb(), member.groupId, ["active"])
      : [],
    loadEventEngagement(getDb(), member.groupId, [row.id], member.userId),
  ]);
  const counts = engagement.get(row.id);
  const hosts = new Set(hostIds);
  if (row.createdBy) hosts.add(row.createdBy);
  const goingPeople = rsvps.filter((r) => r.status === "going");
  const waitlist = rsvps.filter((r) => r.status === "waitlist");
  const mineRow = rsvps.find((r) => r.userId === member.userId);
  const mine = mineRow?.status ?? null;
  const participationCount = participationSeatCount(goingPeople);
  return {
    ...summarize(
      row,
      participationCount,
      mine,
      photos.get(row.id) ?? null,
      counts?.visitCount ?? 0,
      counts?.likeCount ?? 0,
    ),
    liked: counts?.liked ?? false,
    description: row.description,
    latitude: row.latitude,
    longitude: row.longitude,
    rsvpOpen: rsvpOpen(row, new Date()),
    canManage: can(member.role, "active", "events.manage"),
    hostId: row.createdBy,
    hostIds: [...hosts],
    isEventHost: hosts.has(member.userId),
    format: row.format === "online" ? "online" : "in_person",
    visibility: row.visibility === "private" ? "private" : "public",
    meetingUrl: row.meetingUrl,
    invites: invites.map((person) => ({
      userId: person.userId,
      name: nameOf(person),
    })),
    inviteChoices: members
      .filter((person) => person.userId !== member.userId)
      .map((person) => ({
        userId: person.userId,
        name: nameOf(person),
      })),
    auditCapacity: row.auditCapacity,
    myAttendance:
      mine && mine !== "cancelled"
        ? mineRow?.attendance === "audit"
          ? "audit"
          : "participation"
        : null,
    goingPeople: goingPeople.map(personOf),
    waitlist: waitlist.map(personOf),
    form: {
      title: row.title,
      topic: row.topic,
      description: row.description,
      handoutMd: row.handoutMd,
      format: row.format === "online" ? "online" : "in_person",
      visibility: row.visibility === "private" ? "private" : "public",
      meetingUrl: row.meetingUrl,
      location: row.location,
      latitude: row.latitude,
      longitude: row.longitude,
      startsAt: toKoreaDateTimeInput(row.startsAt),
      durationMinutes: Math.round((row.endsAt.getTime() - row.startsAt.getTime()) / 60000),
      capacity: row.capacity,
      auditCapacity: row.auditCapacity,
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
  const place = savedPlace(input);
  const rows = starts.map((startsAt) => ({
    id: crypto.randomUUID(),
    groupId: member.groupId,
    seriesId,
    title: input.title,
    topic: input.topic,
    description: input.description,
    handoutMd: input.handoutMd,
    format: input.format,
    visibility: input.visibility,
    meetingUrl: place.meetingUrl,
    location: place.location,
    latitude: place.latitude,
    longitude: place.longitude,
    startsAt,
    endsAt: new Date(startsAt.getTime() + input.durationMinutes * 60000),
    capacity: input.capacity,
    auditCapacity: input.auditCapacity,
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
  const place = savedPlace(input);
  const updated = await updateEvent(getDb(), member.groupId, eventId, {
    title: input.title,
    topic: input.topic,
    description: input.description,
    handoutMd: input.handoutMd,
    format: input.format,
    visibility: input.visibility,
    meetingUrl: place.meetingUrl,
    location: place.location,
    latitude: place.latitude,
    longitude: place.longitude,
    startsAt,
    endsAt: new Date(startsAt.getTime() + input.durationMinutes * 60000),
  });
  if (!updated) return false;
  await updateEventCapacity(
    getDb(),
    {
      groupId: member.groupId,
      eventId,
      capacity: input.capacity,
      auditCapacity: input.auditCapacity,
    },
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
  attendance: Attendance = "participation",
): Promise<{ ok: true; status: string } | { ok: false; status: number; error: string }> {
  const event = await visibleEvent(member, eventId);
  if (!event) return { ok: false, status: 404, error: "This event no longer exists." };
  if (!going && event.createdBy === member.userId) {
    return { ok: false, status: 403, error: "The host stays on the meetup they created." };
  }
  if (going && attendance === "audit" && !seatsOpen(event.auditCapacity)) {
    return { ok: false, status: 403, error: "Audit seats are closed for this meetup." };
  }
  if (!going && event.createdBy !== member.userId) {
    await removeEventHost(getDb(), eventId, member.userId);
  }
  if (going && !rsvpOpen(event, new Date())) {
    return { ok: false, status: 409, error: "RSVPs are closed for this event." };
  }
  const status = await changeRsvp(
    getDb(),
    { groupId: member.groupId, eventId, userId: member.userId, going, attendance },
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

/** Invite one active member to a private meetup. */
export async function inviteToEvent(
  member: Member,
  eventId: string,
  userId: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (!can(member.role, "active", "events.manage")) {
    return { ok: false, status: 403, error: "A host invites people to a private meetup." };
  }
  const event = await findEvent(getDb(), member.groupId, eventId);
  if (!event) return { ok: false, status: 404, error: "This event no longer exists." };
  if (event.visibility !== "private") {
    return { ok: false, status: 400, error: "Only a private meetup uses invitations." };
  }
  const membership = await findMembership(getDb(), member.groupId, userId);
  if (!membership || membership.status !== "active") {
    return { ok: false, status: 400, error: "Choose an active member." };
  }
  await insertEventInvite(getDb(), { eventId, userId, invitedBy: member.userId });
  return { ok: true };
}
