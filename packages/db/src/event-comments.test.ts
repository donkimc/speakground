import { expect, it } from "vitest";

import { insertEventComment, listEventComments } from "./event-comments";
import { events, groups, user } from "./schema";
import { createTestDb } from "./test-db";

it("lists live comments for one meetup in the group", async () => {
  const db = await createTestDb();
  await db.insert(groups).values({ id: "other", name: "Other" });
  await db.insert(user).values({
    id: "mina",
    name: "Mina",
    email: "mina@example.com",
    displayName: "Mina",
  });
  await db.insert(events).values({
    id: "event-1",
    groupId: "other",
    title: "Sunday meetup",
    startsAt: new Date("2026-12-27T09:00:00Z"),
    endsAt: new Date("2026-12-27T10:00:00Z"),
  });
  await insertEventComment(db, {
    id: "c1",
    groupId: "other",
    eventId: "event-1",
    authorId: "mina",
    body: "See you there.",
  });

  const rows = await listEventComments(db, "other", "event-1");
  expect(rows).toHaveLength(1);
  expect(rows[0]?.body).toBe("See you there.");
  expect(rows[0]?.authorDisplayName).toBe("Mina");
  expect(await listEventComments(db, "main", "event-1")).toEqual([]);
});
