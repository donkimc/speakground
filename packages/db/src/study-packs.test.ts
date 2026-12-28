import { describe, expect, it } from "vitest";

import { insertEvents } from "./events";
import { groups } from "./schema";
import {
  findQuizResponse,
  findStudyPack,
  listPublishedPackEventIds,
  saveDraftPack,
  savePublishedPack,
  saveQuizResponse,
  setPackPublished,
} from "./study-packs";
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
      topic: "Travel",
      startsAt: new Date("2026-12-20T10:00:00Z"),
      endsAt: new Date("2026-12-20T12:00:00Z"),
    },
  ]);
  const draft = { eventId: "e1", groupId: "main", topic: "Travel", promptId: "p@1", model: "m" };
  await saveDraftPack(db, { ...draft, content: { v: 1 } });
  return { db, draft };
}

describe("study packs", () => {
  it("publishes within the group only", async () => {
    const { db } = await setup();
    expect(await setPackPublished(db, "other", "e1", true)).toBe(false);
    expect(await findStudyPack(db, "other", "e1")).toBeNull();
    expect(await setPackPublished(db, "main", "e1", true)).toBe(true);
    expect([...(await listPublishedPackEventIds(db, "main"))]).toEqual(["e1"]);
  });

  it("keeps the latest practice score", async () => {
    const { db } = await setup();
    const attempt = { eventId: "e1", userId: "ann", answers: [0, 1], score: 1 };
    expect(await saveQuizResponse(db, attempt)).toBe(true);
    expect(await saveQuizResponse(db, { ...attempt, score: 2 })).toBe(true);
    expect((await findQuizResponse(db, "e1", "ann"))?.score).toBe(2);
  });

  it("regenerating returns to draft and clears old quiz answers", async () => {
    const { db, draft } = await setup();
    await setPackPublished(db, "main", "e1", true);
    await saveQuizResponse(db, { eventId: "e1", userId: "ann", answers: [0], score: 1 });
    await saveDraftPack(db, { ...draft, content: { v: 2 }, voicePrompt: "Talk about travel." });
    const pack = await findStudyPack(db, "main", "e1");
    expect(pack?.status).toBe("draft");
    expect(pack?.content).toEqual({ v: 2 });
    expect(pack?.voicePrompt).toBe("Talk about travel.");
    expect(await findQuizResponse(db, "e1", "ann")).toBeNull();
  });

  it("publishes an imported pack unless members have scores", async () => {
    const { db, draft } = await setup();
    const imported = { ...draft, content: { v: 3 }, voicePrompt: "Talk." };
    expect(await savePublishedPack(db, { ...imported, groupId: "other" })).toBe("missing");
    expect(await savePublishedPack(db, imported)).toBe("saved");
    const pack = await findStudyPack(db, "main", "e1");
    expect(pack?.status).toBe("published");
    expect(pack?.publishedAt).toBeInstanceOf(Date);
    await saveQuizResponse(db, { eventId: "e1", userId: "ann", answers: [0], score: 1 });
    expect(await savePublishedPack(db, { ...imported, content: { v: 4 } })).toBe("scored");
    expect((await findStudyPack(db, "main", "e1"))?.content).toEqual({ v: 3 });
    expect((await findQuizResponse(db, "e1", "ann"))?.score).toBe(1);
  });
});
