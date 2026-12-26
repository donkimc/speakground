import { describe, expect, it } from "vitest";

import { insertPost } from "./board";
import {
  listVisitedEventIds,
  listVisitedPostIds,
  loadEventEngagement,
  loadPostEngagement,
  recordEventVisit,
  recordPostVisit,
  toggleEventLike,
  togglePostLike,
} from "./engagement";
import { insertEvents } from "./events";
import { groups } from "./schema";
import { addUser, createTestDb } from "./test-db";

async function setup() {
  const db = await createTestDb();
  await db.insert(groups).values({ id: "other", name: "Other" });
  await addUser(db, "ann", "Ann");
  await addUser(db, "ben", "Ben");
  await insertPost(db, {
    id: "p1",
    groupId: "main",
    category: "free",
    title: "Hello",
    body: "body",
    authorId: "ann",
  });
  await insertEvents(db, [
    {
      id: "e1",
      groupId: "main",
      title: "Meetup",
      startsAt: new Date("2026-12-20T10:00:00Z"),
      endsAt: new Date("2026-12-20T12:00:00Z"),
      capacity: null,
    },
  ]);
  return db;
}

describe("engagement", () => {
  it("counts each member once for a post read and a like", async () => {
    const db = await setup();
    await recordPostVisit(db, { groupId: "main", postId: "p1", userId: "ann" });
    await recordPostVisit(db, { groupId: "main", postId: "p1", userId: "ann" });
    await recordPostVisit(db, { groupId: "main", postId: "p1", userId: "ben" });
    expect(await togglePostLike(db, { groupId: "main", postId: "p1", userId: "ben" })).toBe(true);
    const counts = await loadPostEngagement(db, "main", ["p1"], "ben");
    expect(counts.get("p1")).toEqual({ visitCount: 2, likeCount: 1, liked: true });
    expect(await togglePostLike(db, { groupId: "main", postId: "p1", userId: "ben" })).toBe(false);
    expect((await loadPostEngagement(db, "main", ["p1"], "ann")).get("p1")).toEqual({
      visitCount: 2,
      likeCount: 0,
      liked: false,
    });
  });

  it("counts each member once for a meetup visit and a like", async () => {
    const db = await setup();
    await recordEventVisit(db, { groupId: "main", eventId: "e1", userId: "ann" });
    await recordEventVisit(db, { groupId: "main", eventId: "e1", userId: "ann" });
    expect(await toggleEventLike(db, { groupId: "main", eventId: "e1", userId: "ann" })).toBe(true);
    expect((await loadEventEngagement(db, "main", ["e1"], "ann")).get("e1")).toEqual({
      visitCount: 1,
      likeCount: 1,
      liked: true,
    });
    expect((await loadEventEngagement(db, "other", ["e1"], "ann")).get("e1")).toEqual({
      visitCount: 0,
      likeCount: 0,
      liked: false,
    });
  });

  it("lists only the posts and meetups this member has opened", async () => {
    const db = await setup();
    await recordPostVisit(db, { groupId: "main", postId: "p1", userId: "ann" });
    await recordEventVisit(db, { groupId: "main", eventId: "e1", userId: "ann" });

    expect(await listVisitedPostIds(db, "main", "ann", ["p1"])).toEqual(new Set(["p1"]));
    expect(await listVisitedPostIds(db, "main", "ben", ["p1"])).toEqual(new Set());
    expect(await listVisitedEventIds(db, "main", "ann", ["e1"])).toEqual(new Set(["e1"]));
    expect(await listVisitedEventIds(db, "main", "ben", ["e1"])).toEqual(new Set());
    expect(await listVisitedPostIds(db, "main", "ann", [])).toEqual(new Set());
    expect(await listVisitedEventIds(db, "other", "ann", ["e1"])).toEqual(new Set());
  });
});
