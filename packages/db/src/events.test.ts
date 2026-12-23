import { describe, expect, it } from "vitest";

import { insertEventInvite } from "./event-invites";
import {
  changeRsvp,
  countGoing,
  deleteEvent,
  findEvent,
  findNextEvent,
  insertEvents,
  listRsvps,
  listUpcomingEvents,
  removeFromEvent,
  updateEventCapacity,
} from "./events";
import { addUser, createTestDb } from "./test-db";

const rules = {
  statusFor: (capacity: number | null, going: number) =>
    capacity === null || going < capacity ? ("going" as const) : ("waitlist" as const),
  seatsToFill: (capacity: number | null, going: number, waiting: number) =>
    capacity === null ? waiting : Math.max(0, Math.min(waiting, capacity - going)),
};

async function setup(capacity: number | null) {
  const db = await createTestDb();
  for (const id of ["a", "b", "c"]) await addUser(db, id);
  await insertEvents(db, [
    {
      id: "e1",
      groupId: "main",
      title: "Meetup",
      startsAt: new Date("2026-12-20T10:00:00Z"),
      endsAt: new Date("2026-12-20T12:00:00Z"),
      capacity,
    },
  ]);
  return db;
}

const statuses = async (db: Awaited<ReturnType<typeof setup>>) =>
  Object.fromEntries((await listRsvps(db, "e1")).map((r) => [r.userId, r.status]));

describe("deleteEvent", () => {
  it("removes the meetup from its group", async () => {
    const db = await setup(null);
    expect(await deleteEvent(db, "other", "e1")).toBe(false);
    expect(await findEvent(db, "main", "e1")).not.toBeNull();
    expect(await deleteEvent(db, "main", "e1")).toBe(true);
    expect(await findEvent(db, "main", "e1")).toBeNull();
  });
});

describe("changeRsvp", () => {
  it("waitlists once full and promotes when someone cancels", async () => {
    const db = await setup(2);
    const go = (userId: string, going = true) =>
      changeRsvp(db, { groupId: "main", eventId: "e1", userId, going }, rules);

    expect(await go("a")).toBe("going");
    expect(await go("b")).toBe("going");
    expect(await go("c")).toBe("waitlist");
    expect(await go("a", false)).toBe("cancelled");
    expect(await statuses(db)).toEqual({ b: "going", c: "going" });
  });

  it("is idempotent", async () => {
    const db = await setup(null);
    const input = { groupId: "main", eventId: "e1", userId: "a", going: true };
    await changeRsvp(db, input, rules);
    expect(await changeRsvp(db, input, rules)).toBe("going");
    expect(await statuses(db)).toEqual({ a: "going" });
  });

  it("ignores events from another group", async () => {
    const db = await setup(null);
    const result = await changeRsvp(
      db,
      { groupId: "other", eventId: "e1", userId: "a", going: true },
      rules,
    );
    expect(result).toBeNull();
  });

  it("fills new seats when capacity grows", async () => {
    const db = await setup(1);
    for (const userId of ["a", "b", "c"]) {
      await changeRsvp(db, { groupId: "main", eventId: "e1", userId, going: true }, rules);
    }
    await updateEventCapacity(db, { groupId: "main", eventId: "e1", capacity: 2 }, rules);
    expect(await statuses(db)).toEqual({ a: "going", b: "going", c: "waitlist" });
  });

  it("keeps audit seats separate from participation", async () => {
    const db = await setup(1);
    await updateEventCapacity(
      db,
      { groupId: "main", eventId: "e1", capacity: 1, auditCapacity: 1 },
      rules,
    );
    const go = (userId: string, attendance: "participation" | "audit") =>
      changeRsvp(db, { groupId: "main", eventId: "e1", userId, going: true, attendance }, rules);
    expect(await go("a", "participation")).toBe("going");
    expect(await go("b", "participation")).toBe("waitlist");
    expect(await go("c", "audit")).toBe("going");
    expect(await countGoing(db, ["e1"])).toEqual(new Map([["e1", 1]]));
  });

  it("keeps a removed person from taking a seat again", async () => {
    const db = await setup(2);
    await changeRsvp(db, { groupId: "main", eventId: "e1", userId: "a", going: true }, rules);
    expect(await removeFromEvent(db, { groupId: "main", eventId: "e1", userId: "a" }, rules)).toBe(
      true,
    );
    expect(
      await changeRsvp(db, { groupId: "main", eventId: "e1", userId: "a", going: true }, rules),
    ).toBe("removed");
    expect(await statuses(db)).toEqual({});
  });
});

describe("private meetups", () => {
  it("hides a private meetup until the member is invited", async () => {
    const db = await createTestDb();
    await addUser(db, "a");
    await insertEvents(db, [
      {
        id: "priv",
        groupId: "main",
        title: "Private",
        visibility: "private",
        startsAt: new Date("2026-12-27T10:00:00Z"),
        endsAt: new Date("2026-12-27T12:00:00Z"),
      },
    ]);
    const now = new Date("2026-12-20T00:00:00Z");
    const member = { userId: "a", includePrivate: false };
    expect(await listUpcomingEvents(db, "main", now, 20, member)).toEqual([]);
    expect(await findNextEvent(db, "main", now, member)).toBeNull();
    await insertEventInvite(db, { eventId: "priv", userId: "a", invitedBy: "a" });
    expect((await listUpcomingEvents(db, "main", now, 20, member)).map((row) => row.id)).toEqual([
      "priv",
    ]);
    expect((await findNextEvent(db, "main", now, member))?.id).toBe("priv");
  });
});
