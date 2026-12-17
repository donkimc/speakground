import { describe, expect, it } from "vitest";

import { checkIn, listAttendance, listUserAttendance, removeAttendance } from "./attendance";
import { insertEvents } from "./events";
import { groups } from "./schema";
import { addUser, createTestDb } from "./test-db";

async function setup() {
  const db = await createTestDb();
  await db.insert(groups).values({ id: "other", name: "Other" });
  await addUser(db, "ann", "Ann");
  const event = (id: string, groupId: string, day: number) => ({
    id,
    groupId,
    title: id,
    startsAt: new Date(Date.UTC(2026, 11, day, 10)),
    endsAt: new Date(Date.UTC(2026, 11, day, 12)),
  });
  await insertEvents(db, [
    event("e1", "main", 13),
    event("e2", "main", 20),
    event("x", "other", 20),
  ]);
  return db;
}

describe("attendance", () => {
  it("checks in once", async () => {
    const db = await setup();
    expect(await checkIn(db, { eventId: "e1", userId: "ann", method: "qr" })).toBe(true);
    expect(await checkIn(db, { eventId: "e1", userId: "ann", method: "manual" })).toBe(false);
    expect((await listAttendance(db, "e1")).map((a) => a.method)).toEqual(["qr"]);
    await removeAttendance(db, "e1", "ann");
    expect(await listAttendance(db, "e1")).toEqual([]);
  });

  it("lists a member's history in one group, newest first", async () => {
    const db = await setup();
    for (const eventId of ["e1", "e2", "x"]) {
      await checkIn(db, { eventId, userId: "ann", method: "qr" });
    }
    expect((await listUserAttendance(db, "main", "ann")).map((a) => a.eventId)).toEqual([
      "e2",
      "e1",
    ]);
  });
});
