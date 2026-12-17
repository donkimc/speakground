import { describe, expect, it } from "vitest";

import {
  deleteComment,
  findComment,
  findPinnedNotice,
  findPost,
  insertComment,
  insertPost,
  listComments,
  listPosts,
  updatePost,
} from "./board";
import { groups } from "./schema";
import { addUser, createTestDb } from "./test-db";

async function setup() {
  const db = await createTestDb();
  await db.insert(groups).values({ id: "other", name: "Other" });
  await addUser(db, "ann", "Ann");
  const post = (id: string, category: string, groupId = "main") =>
    insertPost(db, { id, groupId, category, title: id, body: "body", authorId: "ann" });
  await post("n1", "notice");
  await post("f1", "free");
  await post("x1", "free", "other");
  return db;
}

describe("board", () => {
  it("lists the group's posts with pinned ones first", async () => {
    const db = await setup();
    await updatePost(db, "main", "n1", { pinned: true });
    expect((await listPosts(db, "main", null)).map((p) => p.id)).toEqual(["n1", "f1"]);
    expect((await listPosts(db, "main", "free")).map((p) => p.id)).toEqual(["f1"]);
    expect((await findPinnedNotice(db, "main"))?.id).toBe("n1");
  });

  it("keeps posts inside their group", async () => {
    const db = await setup();
    expect(await findPost(db, "main", "x1")).toBeNull();
    expect(await updatePost(db, "main", "x1", { title: "hacked" })).toBe(false);
  });

  it("hides deleted posts", async () => {
    const db = await setup();
    await updatePost(db, "main", "f1", { deletedAt: new Date() });
    expect(await findPost(db, "main", "f1")).toBeNull();
    expect(await updatePost(db, "main", "f1", { title: "again" })).toBe(false);
  });

  it("counts live comments and scopes comment lookups", async () => {
    const db = await setup();
    await insertComment(db, { id: "c1", postId: "f1", authorId: "ann", body: "nice" });
    await insertComment(db, { id: "c2", postId: "f1", authorId: "ann", body: "gone" });
    await insertComment(db, { id: "c3", postId: "x1", authorId: "ann", body: "elsewhere" });
    await deleteComment(db, "c2");
    expect((await listPosts(db, "main", "free"))[0]?.commentCount).toBe(1);
    expect((await listComments(db, "f1")).map((c) => c.deletedAt === null)).toEqual([true, false]);
    expect(await findComment(db, "main", "c3")).toBeNull();
  });
});
