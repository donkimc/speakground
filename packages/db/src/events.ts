import { and, asc, count, desc, eq, gte, inArray, lt, ne, or, type SQL, sql } from "drizzle-orm";

import type { Database } from "./client";
import { eventRsvps, events, user } from "./schema";

export type EventRow = typeof events.$inferSelect;
type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
type AttendanceKind = "participation" | "audit";

/** Pass `includePrivate` for a host or cohost. Other members only see public meetups and invites. */
export type EventViewer = { userId: string; includePrivate: boolean };

function asAttendance(value: string | null | undefined): AttendanceKind {
  return value === "audit" ? "audit" : "participation";
}

function visibleWhere(viewer?: EventViewer): SQL | undefined {
  if (!viewer || viewer.includePrivate) return undefined;
  return or(
    eq(events.visibility, "public"),
    sql`exists (
      select 1 from event_invites
      where event_invites.event_id = ${events.id}
        and event_invites.user_id = ${viewer.userId}
    )`,
  );
}

export async function insertEvents(db: Database, rows: (typeof events.$inferInsert)[]) {
  if (rows.length === 0) return;
  await db.insert(events).values(rows);
}

/** Removes the meetup and the rows that belong to it. Photos stay in the album. */
export async function deleteEvent(db: Database, groupId: string, eventId: string) {
  const rows = await db
    .delete(events)
    .where(and(eq(events.groupId, groupId), eq(events.id, eventId)))
    .returning({ id: events.id });
  return rows.length > 0;
}

export async function findEvent(db: Database, groupId: string, eventId: string) {
  const rows = await db
    .select()
    .from(events)
    .where(and(eq(events.groupId, groupId), eq(events.id, eventId)))
    .limit(1);
  return rows[0] ?? null;
}

/** Events that have not ended yet, soonest first, including cancelled ones. */
export async function listUpcomingEvents(
  db: Database,
  groupId: string,
  now: Date,
  limit = 20,
  viewer?: EventViewer,
) {
  const visibility = visibleWhere(viewer);
  return db
    .select()
    .from(events)
    .where(
      and(
        eq(events.groupId, groupId),
        gte(events.endsAt, now),
        ...(visibility ? [visibility] : []),
      ),
    )
    .orderBy(asc(events.startsAt))
    .limit(limit);
}

export async function listPastEvents(
  db: Database,
  groupId: string,
  now: Date,
  limit = 10,
  viewer?: EventViewer,
) {
  const visibility = visibleWhere(viewer);
  return db
    .select()
    .from(events)
    .where(
      and(eq(events.groupId, groupId), lt(events.endsAt, now), ...(visibility ? [visibility] : [])),
    )
    .orderBy(desc(events.startsAt))
    .limit(limit);
}

/** Every meetup in the group that this viewer may see, soonest first. */
export async function listVisibleEvents(db: Database, groupId: string, viewer?: EventViewer) {
  const visibility = visibleWhere(viewer);
  return db
    .select()
    .from(events)
    .where(and(eq(events.groupId, groupId), ...(visibility ? [visibility] : [])))
    .orderBy(asc(events.startsAt));
}

/** The next scheduled meetup that has not ended. */
export async function findNextEvent(
  db: Database,
  groupId: string,
  now: Date,
  viewer?: EventViewer,
) {
  const visibility = visibleWhere(viewer);
  const rows = await db
    .select()
    .from(events)
    .where(
      and(
        eq(events.groupId, groupId),
        gte(events.endsAt, now),
        eq(events.status, "scheduled"),
        ...(visibility ? [visibility] : []),
      ),
    )
    .orderBy(asc(events.startsAt))
    .limit(1);
  return rows[0] ?? null;
}

export async function updateEvent(
  db: Database,
  groupId: string,
  eventId: string,
  patch: Partial<
    Pick<
      EventRow,
      | "title"
      | "topic"
      | "description"
      | "location"
      | "latitude"
      | "longitude"
      | "startsAt"
      | "endsAt"
      | "capacity"
      | "auditCapacity"
      | "visibility"
      | "format"
      | "meetingUrl"
      | "handoutMd"
      | "status"
    >
  >,
): Promise<boolean> {
  const rows = await db
    .update(events)
    .set(patch)
    .where(and(eq(events.groupId, groupId), eq(events.id, eventId)))
    .returning({ id: events.id });
  return rows.length > 0;
}

/** Everyone who answered, with display names. Waitlist in the order people asked. */
export async function listRsvps(db: Database, eventId: string) {
  return db
    .select({
      userId: eventRsvps.userId,
      status: eventRsvps.status,
      attendance: eventRsvps.attendance,
      requestedAt: eventRsvps.requestedAt,
      displayName: user.displayName,
      name: user.name,
      image: user.image,
      profileFruit: user.profileFruit,
    })
    .from(eventRsvps)
    .innerJoin(user, eq(eventRsvps.userId, user.id))
    .where(and(eq(eventRsvps.eventId, eventId), ne(eventRsvps.status, "cancelled")))
    .orderBy(asc(eventRsvps.requestedAt));
}

/** Going counts split by participation and audit. */
export async function countByAttendance(db: Database, eventIds: readonly string[]) {
  const totals = new Map<string, { participation: number; audit: number }>();
  if (eventIds.length === 0) return totals;
  const rows = await db
    .select({
      eventId: eventRsvps.eventId,
      attendance: eventRsvps.attendance,
      going: count(),
    })
    .from(eventRsvps)
    .where(and(inArray(eventRsvps.eventId, [...eventIds]), eq(eventRsvps.status, "going")))
    .groupBy(eventRsvps.eventId, eventRsvps.attendance);
  for (const row of rows) {
    const current = totals.get(row.eventId) ?? { participation: 0, audit: 0 };
    if (row.attendance === "audit") current.audit = row.going;
    else current.participation = row.going;
    totals.set(row.eventId, current);
  }
  return totals;
}

/** The person's RSVP status and attendance for each listed event. */
export async function listUserRsvpDetails(
  db: Database,
  userId: string,
  eventIds: readonly string[],
) {
  if (eventIds.length === 0) return new Map<string, { status: string; attendance: string }>();
  const rows = await db
    .select({
      eventId: eventRsvps.eventId,
      status: eventRsvps.status,
      attendance: eventRsvps.attendance,
    })
    .from(eventRsvps)
    .where(and(eq(eventRsvps.userId, userId), inArray(eventRsvps.eventId, [...eventIds])));
  return new Map(
    rows.map((row) => [row.eventId, { status: row.status, attendance: row.attendance }]),
  );
}

/** Participation going counts per event for list views. Audit RSVPs are not seats. */
export async function countGoing(db: Database, eventIds: readonly string[]) {
  if (eventIds.length === 0) return new Map<string, number>();
  const rows = await db
    .select({ eventId: eventRsvps.eventId, going: count() })
    .from(eventRsvps)
    .where(
      and(
        inArray(eventRsvps.eventId, [...eventIds]),
        eq(eventRsvps.status, "going"),
        ne(eventRsvps.attendance, "audit"),
      ),
    )
    .groupBy(eventRsvps.eventId);
  return new Map(rows.map((row) => [row.eventId, row.going]));
}

export async function findRsvp(db: Database, eventId: string, userId: string) {
  const rows = await db
    .select()
    .from(eventRsvps)
    .where(and(eq(eventRsvps.eventId, eventId), eq(eventRsvps.userId, userId)))
    .limit(1);
  return rows[0] ?? null;
}

/** Meetups in this group where the person is going, including audit. */
export async function countUserGoingEvents(db: Database, groupId: string, userId: string) {
  const rows = await db
    .select({ n: count() })
    .from(eventRsvps)
    .innerJoin(events, eq(eventRsvps.eventId, events.id))
    .where(
      and(
        eq(events.groupId, groupId),
        eq(eventRsvps.userId, userId),
        eq(eventRsvps.status, "going"),
      ),
    );
  return rows[0]?.n ?? 0;
}

/** The person's own RSVP status for each listed event. */
export async function listUserRsvps(db: Database, userId: string, eventIds: readonly string[]) {
  if (eventIds.length === 0) return new Map<string, string>();
  const rows = await db
    .select({ eventId: eventRsvps.eventId, status: eventRsvps.status })
    .from(eventRsvps)
    .where(and(eq(eventRsvps.userId, userId), inArray(eventRsvps.eventId, [...eventIds])));
  return new Map(rows.map((row) => [row.eventId, row.status]));
}

export type RsvpRules = {
  statusFor: (capacity: number | null, goingCount: number) => "going" | "waitlist";
  seatsToFill: (capacity: number | null, goingCount: number, waiting: number) => number;
};

async function goingCount(tx: Tx, eventId: string, attendance: AttendanceKind): Promise<number> {
  const rows = await tx
    .select({ n: count() })
    .from(eventRsvps)
    .where(
      and(
        eq(eventRsvps.eventId, eventId),
        eq(eventRsvps.status, "going"),
        eq(eventRsvps.attendance, attendance),
      ),
    );
  return rows[0]?.n ?? 0;
}

/** Move the earliest waitlisted people into open seats of one attendance kind. */
async function promoteWaitlist(
  tx: Tx,
  eventId: string,
  attendance: AttendanceKind,
  capacity: number | null,
  rules: RsvpRules,
) {
  const waiting = await tx
    .select({ userId: eventRsvps.userId })
    .from(eventRsvps)
    .where(
      and(
        eq(eventRsvps.eventId, eventId),
        eq(eventRsvps.status, "waitlist"),
        eq(eventRsvps.attendance, attendance),
      ),
    )
    .orderBy(asc(eventRsvps.requestedAt));
  const seats = rules.seatsToFill(
    capacity,
    await goingCount(tx, eventId, attendance),
    waiting.length,
  );
  for (const row of waiting.slice(0, seats)) {
    await tx
      .update(eventRsvps)
      .set({ status: "going" })
      .where(and(eq(eventRsvps.eventId, eventId), eq(eventRsvps.userId, row.userId)));
  }
}

function seatCap(
  event: { capacity: number | null; auditCapacity: number | null },
  attendance: AttendanceKind,
): number | null {
  return attendance === "audit" ? event.auditCapacity : event.capacity;
}

/**
 * Join or leave an event. The event row is locked so two people can't take the
 * last seat at once. Returns the person's new status, or null if the event is gone.
 * Participation and audit each have their own seats and waitlist.
 */
export async function changeRsvp(
  db: Database,
  input: {
    groupId: string;
    eventId: string;
    userId: string;
    going: boolean;
    attendance?: AttendanceKind;
  },
  rules: RsvpRules,
): Promise<string | null> {
  return db.transaction(async (tx) => {
    const locked = await tx
      .select({ capacity: events.capacity, auditCapacity: events.auditCapacity })
      .from(events)
      .where(and(eq(events.groupId, input.groupId), eq(events.id, input.eventId)))
      .for("update");
    const event = locked[0];
    if (!event) return null;

    const current = await tx
      .select({
        status: eventRsvps.status,
        attendance: eventRsvps.attendance,
        removedByHost: eventRsvps.removedByHost,
      })
      .from(eventRsvps)
      .where(and(eq(eventRsvps.eventId, input.eventId), eq(eventRsvps.userId, input.userId)));
    const was = current[0]?.status;
    const attendance = asAttendance(input.attendance ?? current[0]?.attendance);

    if (input.going) {
      if (current[0]?.removedByHost) return "removed";
      if (was === "going" || was === "waitlist") return was;
      const status = rules.statusFor(
        seatCap(event, attendance),
        await goingCount(tx, input.eventId, attendance),
      );
      await tx
        .insert(eventRsvps)
        .values({ eventId: input.eventId, userId: input.userId, status, attendance })
        .onConflictDoUpdate({
          target: [eventRsvps.eventId, eventRsvps.userId],
          set: { status, attendance, requestedAt: new Date() },
        });
      return status;
    }

    if (!was || was === "cancelled") return "cancelled";
    const kind = asAttendance(current[0]?.attendance);
    await tx
      .update(eventRsvps)
      .set({ status: "cancelled" })
      .where(and(eq(eventRsvps.eventId, input.eventId), eq(eventRsvps.userId, input.userId)));
    if (was === "going") {
      await promoteWaitlist(tx, input.eventId, kind, seatCap(event, kind), rules);
    }
    return "cancelled";
  });
}

/** Take away this person's seat. They cannot RSVP for this meetup again. */
export async function removeFromEvent(
  db: Database,
  input: { groupId: string; eventId: string; userId: string },
  rules: RsvpRules,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const locked = await tx
      .select({ capacity: events.capacity, auditCapacity: events.auditCapacity })
      .from(events)
      .where(and(eq(events.groupId, input.groupId), eq(events.id, input.eventId)))
      .for("update");
    const event = locked[0];
    if (!event) return false;

    const current = await tx
      .select({ status: eventRsvps.status, attendance: eventRsvps.attendance })
      .from(eventRsvps)
      .where(and(eq(eventRsvps.eventId, input.eventId), eq(eventRsvps.userId, input.userId)));
    const was = current[0]?.status;
    const kind = asAttendance(current[0]?.attendance);

    await tx
      .insert(eventRsvps)
      .values({
        eventId: input.eventId,
        userId: input.userId,
        status: "cancelled",
        removedByHost: true,
      })
      .onConflictDoUpdate({
        target: [eventRsvps.eventId, eventRsvps.userId],
        set: { status: "cancelled", removedByHost: true },
      });
    if (was === "going")
      await promoteWaitlist(tx, input.eventId, kind, seatCap(event, kind), rules);
    return true;
  });
}

/** Change seat counts and fill any new seats from each waitlist. */
export async function updateEventCapacity(
  db: Database,
  input: {
    groupId: string;
    eventId: string;
    capacity: number | null;
    auditCapacity?: number | null;
  },
  rules: RsvpRules,
) {
  await db.transaction(async (tx) => {
    const patch: { capacity: number | null; auditCapacity?: number | null } = {
      capacity: input.capacity,
    };
    if (input.auditCapacity !== undefined) patch.auditCapacity = input.auditCapacity;
    const locked = await tx
      .update(events)
      .set(patch)
      .where(and(eq(events.groupId, input.groupId), eq(events.id, input.eventId)))
      .returning({ capacity: events.capacity, auditCapacity: events.auditCapacity });
    const event = locked[0];
    if (!event) return;
    await promoteWaitlist(tx, input.eventId, "participation", event.capacity, rules);
    await promoteWaitlist(tx, input.eventId, "audit", event.auditCapacity, rules);
  });
}
