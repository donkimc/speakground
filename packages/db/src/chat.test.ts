import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  CHAT_CHANNEL,
  type ChatNotice,
  countUnread,
  deleteMessage,
  ensureEventRooms,
  ensureGroupRoom,
  findRoom,
  insertMessage,
  lastMessages,
  listMessagesAfter,
  listRecentMessages,
  markRead,
} from "./chat";
import { insertEvents } from "./events";
import { groups, user } from "./schema";
import { addUser, createTestDatabase, createTestDb } from "./test-db";

async function setup() {
  const db = await createTestDb();
  await db.insert(groups).values({ id: "other", name: "Other" });
  await addUser(db, "ann", "Ann");
  await addUser(db, "bo", "Bo");
  const room = await ensureGroupRoom(db, "main");
  return { db, room };
}

describe("chat rooms", () => {
  it("creates one group room per group", async () => {
    const { db, room } = await setup();
    expect((await ensureGroupRoom(db, "main")).id).toBe(room.id);
  });

  it("finds rooms only inside their group", async () => {
    const { db, room } = await setup();
    expect(await findRoom(db, "main", room.id)).not.toBeNull();
    expect(await findRoom(db, "other", room.id)).toBeNull();
  });

  it("creates event rooms on first use", async () => {
    const { db } = await setup();
    await insertEvents(db, [
      {
        id: "e1",
        groupId: "main",
        title: "Meetup",
        startsAt: new Date("2026-12-20T10:00:00Z"),
        endsAt: new Date("2026-12-20T12:00:00Z"),
      },
    ]);
    const first = await ensureEventRooms(db, "main", ["e1"]);
    const again = await ensureEventRooms(db, "main", ["e1"]);
    expect(first.map((r) => r.id)).toEqual(again.map((r) => r.id));
    expect((await findRoom(db, "main", first[0]?.id ?? ""))?.eventTitle).toBe("Meetup");
  });
});

describe("chat messages", () => {
  it("stores, lists and resumes after an id", async () => {
    const { db, room } = await setup();
    const one = await insertMessage(db, { roomId: room.id, userId: "ann", body: "Hi!" });
    const two = await insertMessage(db, { roomId: room.id, userId: "bo", body: "안녕" });
    expect(one.author).toBe("Ann");
    expect((await listRecentMessages(db, room.id)).map((m) => m.body)).toEqual(["Hi!", "안녕"]);
    expect((await listMessagesAfter(db, room.id, one.id)).map((m) => m.id)).toEqual([two.id]);
    expect((await lastMessages(db, [room.id])).get(room.id)?.id).toBe(two.id);
  });

  it("hides deleted text and deleted authors", async () => {
    const { db, room } = await setup();
    const message = await insertMessage(db, { roomId: room.id, userId: "ann", body: "oops" });
    expect(await deleteMessage(db, room.id, message.id)).toBe(true);
    expect(await deleteMessage(db, room.id, message.id)).toBe(false);
    await insertMessage(db, { roomId: room.id, userId: "bo", body: "bye" });
    await db.delete(user).where(eq(user.id, "bo"));
    const [deleted, orphan] = await listRecentMessages(db, room.id);
    expect(deleted?.body).toBeNull();
    expect(orphan?.author).toBeNull();
    expect(orphan?.body).toBe("bye");
  });

  it("counts unread messages from other people", async () => {
    const { db, room } = await setup();
    const first = await insertMessage(db, { roomId: room.id, userId: "bo", body: "1" });
    await insertMessage(db, { roomId: room.id, userId: "bo", body: "2" });
    await insertMessage(db, { roomId: room.id, userId: "ann", body: "mine" });
    expect((await countUnread(db, "ann", [room.id])).get(room.id)).toBe(2);
    await markRead(db, room.id, "ann", first.id);
    expect((await countUnread(db, "ann", [room.id])).get(room.id)).toBe(1);
    await markRead(db, room.id, "ann", 0);
    expect((await countUnread(db, "ann", [room.id])).get(room.id)).toBe(1);
  });
});

describe("chat notifications", () => {
  it("announces new and deleted messages on the chat channel", async () => {
    const { db, client } = await createTestDatabase();
    await addUser(db, "ann", "Ann");
    const room = await ensureGroupRoom(db, "main");
    const notices: ChatNotice[] = [];
    await client.listen(CHAT_CHANNEL, (payload) => notices.push(JSON.parse(payload) as ChatNotice));

    const message = await insertMessage(db, { roomId: room.id, userId: "ann", body: "hello" });
    await deleteMessage(db, room.id, message.id);
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(notices).toEqual([
      { type: "message", roomId: room.id, message },
      { type: "delete", roomId: room.id, id: message.id },
    ]);
  });
});
