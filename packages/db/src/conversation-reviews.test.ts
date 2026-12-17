import { describe, expect, it } from "vitest";

import { findConversationReview, saveConversationReview } from "./conversation-reviews";
import { insertEvents } from "./events";
import { groups } from "./schema";
import { addUser, createTestDb } from "./test-db";

async function setup() {
  const db = await createTestDb();
  await db.insert(groups).values({ id: "other", name: "Other" });
  await addUser(db, "ann");
  await insertEvents(db, [
    {
      id: "e1",
      groupId: "main",
      title: "Meetup",
      startsAt: new Date("2026-12-17T10:00:00Z"),
      endsAt: new Date("2026-12-17T11:30:00Z"),
    },
  ]);
  return db;
}

describe("conversation reviews", () => {
  it("saves a review for the group and replaces it", async () => {
    const db = await setup();
    await saveConversationReview(db, {
      eventId: "e1",
      groupId: "main",
      transcript: "We ordered coffee.",
      content: { v: 1 },
      promptId: "conversation-review@1",
      model: "m",
      uploadedBy: "ann",
    });
    await saveConversationReview(db, {
      eventId: "e1",
      groupId: "main",
      transcript: "We asked for a large.",
      content: { v: 2 },
      promptId: "conversation-review@1",
      model: "m",
      uploadedBy: "ann",
    });
    const row = await findConversationReview(db, "main", "e1");
    expect(row?.transcript).toBe("We asked for a large.");
    expect(row?.content).toEqual({ v: 2 });
    expect(row?.uploaderName ?? row?.uploaderFallback).toBe("ann");
    expect(await findConversationReview(db, "other", "e1")).toBeNull();
  });
});
