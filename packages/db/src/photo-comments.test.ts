import { expect, it } from "vitest";

import { insertPhotoComment, listPhotoComments } from "./photo-comments";
import { insertPhoto } from "./photos";
import { groups, user } from "./schema";
import { createTestDb } from "./test-db";

it("lists live comments for one photo in the group", async () => {
  const db = await createTestDb();
  await db.insert(groups).values({ id: "other", name: "Other" });
  await db.insert(user).values({
    id: "mina",
    name: "Mina",
    email: "mina@example.com",
    displayName: "Mina",
  });
  await insertPhoto(db, {
    id: "photo-1",
    groupId: "other",
    bucketKey: "photos/other/photo-1.jpg",
    thumbKey: "photos/other/photo-1_thumb.jpg",
    width: 100,
    height: 80,
  });
  await insertPhotoComment(db, {
    id: "c1",
    groupId: "other",
    photoId: "photo-1",
    authorId: "mina",
    body: "Nice cafe.",
  });

  const rows = await listPhotoComments(db, "other", "photo-1");
  expect(rows).toHaveLength(1);
  expect(rows[0]?.body).toBe("Nice cafe.");
  expect(rows[0]?.authorDisplayName).toBe("Mina");
  expect(await listPhotoComments(db, "main", "photo-1")).toEqual([]);
});
