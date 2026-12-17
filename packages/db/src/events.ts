import { and, asc, count, desc, eq, gte, inArray, lt, ne } from "drizzle-orm";

import type { Database } from "./client";
import { eventRsvps, events, user } from "./schema";

export type EventRow = typeof events.$inferSelect;
type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

export async function insertEvents(db: Database, rows: (typeof events.$inferInsert)[]) {
  if (rows.length === 0) return;
  await db.insert(events).values(rows);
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
export async function listUpcomingEvents(db: Database, groupId: string, now: Date, limit = 20) {
  return db
    .select()
    .from(events)
    .where(and(eq(events.groupId, groupId), gte(events.endsAt, now)))
    .orderBy(asc(events.startsAt))
    .limit(limit);
}

export async function listPastEvents(db: Database, groupId: string, now: Date, limit = 10) {
  return db
    .select()
    .from(events)
    .where(and(eq(events.groupId, groupId), lt(events.endsAt, now)))
    .orderBy(desc(events.startsAt))
    .limit(limit);
}

/** The next scheduled meetup that has not ended. */
export async function findNextEvent(db: Database, groupId: string, now: Date) {
  const rows = await db
    .select()
    .from(events)
    .where(
      and(eq(events.groupId, groupId), gte(events.endsAt, now), eq(events.status, "scheduled")),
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
      requestedAt: eventRsvps.requestedAt,
      displayName: user.displayName,
      name: user.name,
    })
    .from(eventRsvps)
    .innerJoin(user, eq(eventRsvps.userId, user.id))
    .where(and(eq(eventRsvps.eventId, eventId), ne(eventRsvps.status, "cancelled")))
    .orderBy(asc(eventRsvps.requestedAt));
}

/** Going counts per event for list views. */
export async function countGoing(db: Database, eventIds: readonly string[]) {
  if (eventIds.length === 0) return new Map<string, number>();
  const rows = await db
    .select({ eventId: eventRsvps.eventId, going: count() })
    .from(eventRsvps)
    .where(and(inArray(eventRsvps.eventId, [...eventIds]), eq(eventRsvps.status, "going")))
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

async function goingCount(tx: Tx, eventId: string): Promise<number> {
  const rows = await tx
    .select({ n: count() })
    .from(eventRsvps)
    .where(and(eq(eventRsvps.eventId, eventId), eq(eventRsvps.status, "going")));
  return rows[0]?.n ?? 0;
}

/** Move the earliest waitlisted people into open seats. Caller holds the event row lock. */
async function promoteWaitlist(tx: Tx, eventId: string, capacity: number | null, rules: RsvpRules) {
  const waiting = await tx
    .select({ userId: eventRsvps.userId })
    .from(eventRsvps)
    .where(and(eq(eventRsvps.eventId, eventId), eq(eventRsvps.status, "waitlist")))
    .orderBy(asc(eventRsvps.requestedAt));
  const seats = rules.seatsToFill(capacity, await goingCount(tx, eventId), waiting.length);
  for (const row of waiting.slice(0, seats)) {
    await tx
      .update(eventRsvps)
      .set({ status: "going" })
      .where(and(eq(eventRsvps.eventId, eventId), eq(eventRsvps.userId, row.userId)));
  }
}

/**
 * Join or leave an event. The event row is locked so two people can't take the
 * last seat at once. Returns the person's new status, or null if the event is gone.
 */
export async function changeRsvp(
  db: Database,
  input: { groupId: string; eventId: string; userId: string; going: boolean },
  rules: RsvpRules,
): Promise<string | null> {
  return db.transaction(async (tx) => {
    const locked = await tx
      .select({ capacity: events.capacity })
      .from(events)
      .where(and(eq(events.groupId, input.groupId), eq(events.id, input.eventId)))
      .for("update");
    const event = locked[0];
    if (!event) return null;

    const current = await tx
      .select({ status: eventRsvps.status, removedByHost: eventRsvps.removedByHost })
      .from(eventRsvps)
      .where(and(eq(eventRsvps.eventId, input.eventId), eq(eventRsvps.userId, input.userId)));
    const was = current[0]?.status;

    if (input.going) {
      if (current[0]?.removedByHost) return "removed";
      if (was === "going" || was === "waitlist") return was;
      const status = rules.statusFor(event.capacity, await goingCount(tx, input.eventId));
      await tx
        .insert(eventRsvps)
        .values({ eventId: input.eventId, userId: input.userId, status })
        .onConflictDoUpdate({
          target: [eventRsvps.eventId, eventRsvps.userId],
          set: { status, requestedAt: new Date() },
        });
      return status;
    }

    if (!was || was === "cancelled") return "cancelled";
    await tx
      .update(eventRsvps)
      .set({ status: "cancelled" })
      .where(and(eq(eventRsvps.eventId, input.eventId), eq(eventRsvps.userId, input.userId)));
    if (was === "going") await promoteWaitlist(tx, input.eventId, event.capacity, rules);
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
      .select({ capacity: events.capacity })
      .from(events)
      .where(and(eq(events.groupId, input.groupId), eq(events.id, input.eventId)))
      .for("update");
    if (!locked[0]) return false;

    const current = await tx
      .select({ status: eventRsvps.status })
      .from(eventRsvps)
      .where(and(eq(eventRsvps.eventId, input.eventId), eq(eventRsvps.userId, input.userId)));
    const was = current[0]?.status;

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
    if (was === "going") await promoteWaitlist(tx, input.eventId, locked[0].capacity, rules);
    return true;
  });
}

/** Change capacity and fill any new seats from the waitlist in one step. */
export async function updateEventCapacity(
  db: Database,
  input: { groupId: string; eventId: string; capacity: number | null },
  rules: RsvpRules,
) {
  await db.transaction(async (tx) => {
    const locked = await tx
      .update(events)
      .set({ capacity: input.capacity })
      .where(and(eq(events.groupId, input.groupId), eq(events.id, input.eventId)))
      .returning({ id: events.id });
    if (locked.length === 0) return;
    await promoteWaitlist(tx, input.eventId, input.capacity, rules);
  });
}
