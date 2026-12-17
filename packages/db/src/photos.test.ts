import { describe, expect, it } from "vitest";

import { insertEvents } from "./events";
import { deletePhoto, findPhoto, insertPhoto, listPhotos } from "./photos";
import { groups } from "./schema";
import { addUser, createTestDb } from "./test-db";

async function setup() {
  const db = await createTestDb();
  await db.insert(groups).values({ id: "other", name: "Other" });
  await addUser(db, "ann", "Ann");
  await insertEvents(db, [
    {
      id: "e1",
      groupId: "main",
      title: "Meetup",
      startsAt: new Date("2026-12-20T10:00:00Z"),
      endsAt: new Date("2026-12-20T12:00:00Z"),
    },
  ]);
  const photo = (id: string, groupId: string, eventId: string | null) =>
    insertPhoto(db, {
      id,
      groupId,
      eventId,
      uploaderId: "ann",
      bucketKey: `${id}.jpg`,
      thumbKey: `${id}_t.jpg`,
      width: 10,
      height: 10,
    });
  await photo("p1", "main", "e1");
  await photo("p2", "main", null);
  await photo("x1", "other", null);
  return db;
}

describe("photos", () => {
  it("lists the group's photos, optionally by event", async () => {
    const db = await setup();
    expect((await listPhotos(db, "main", null)).map((p) => p.id).sort()).toEqual(["p1", "p2"]);
    const [tagged] = await listPhotos(db, "main", "e1");
    expect(tagged?.id).toBe("p1");
    expect(tagged?.eventTitle).toBe("Meetup");
  });

  it("keeps photos inside their group", async () => {
    const db = await setup();
    expect(await findPhoto(db, "main", "x1")).toBeNull();
    expect(await deletePhoto(db, "main", "x1")).toBeNull();
  });

  it("deletes once and returns the files to remove", async () => {
    const db = await setup();
    expect(await deletePhoto(db, "main", "p1")).toEqual({
      bucketKey: "p1.jpg",
      thumbKey: "p1_t.jpg",
    });
    expect(await deletePhoto(db, "main", "p1")).toBeNull();
    expect(await findPhoto(db, "main", "p1")).toBeNull();
  });
});
