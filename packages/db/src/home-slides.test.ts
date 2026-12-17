import { describe, expect, it } from "vitest";

import {
  appendHomeSlidePhoto,
  HOME_SLIDE_STOCK,
  listHomeSlides,
  removeHomeSlide,
} from "./home-slides";
import { deletePhoto, insertPhoto } from "./photos";
import { groups } from "./schema";
import { addUser, createTestDb } from "./test-db";

async function addPhoto(db: Awaited<ReturnType<typeof createTestDb>>, id: string, groupId: string) {
  await insertPhoto(db, {
    id,
    groupId,
    uploaderId: "ann",
    bucketKey: `${id}.jpg`,
    thumbKey: `${id}_t.jpg`,
    width: 10,
    height: 10,
    caption: "After class",
  });
}

describe("home slides", () => {
  it("starts a fresh database with the generated pictures, oldest first", async () => {
    const db = await createTestDb();
    const slides = await listHomeSlides(db, "main");
    expect(slides.map((slide) => slide.publicPath)).toEqual(
      HOME_SLIDE_STOCK.map((slide) => slide.publicPath),
    );
    expect(slides.map((slide) => slide.position)).toEqual([0, 1, 2]);
  });

  it("keeps the remaining order after a removal and does not seed them again", async () => {
    const db = await createTestDb();
    const slides = await listHomeSlides(db, "main");
    expect(await removeHomeSlide(db, "main", slides[0]?.id ?? "")).toBe(true);
    const again = await listHomeSlides(db, "main");
    expect(again.map((slide) => slide.id)).toEqual([slides[1]?.id, slides[2]?.id]);
  });

  it("appends a meetup photo at the end, once", async () => {
    const db = await createTestDb();
    await addUser(db, "ann");
    await addPhoto(db, "p1", "main");
    await appendHomeSlidePhoto(db, { groupId: "main", photoId: "p1", alt: "After class" });
    await appendHomeSlidePhoto(db, { groupId: "main", photoId: "p1", alt: "After class" });
    const slides = await listHomeSlides(db, "main");
    expect(slides.map((slide) => slide.photoId)).toEqual([null, null, null, "p1"]);
    expect(slides.at(-1)?.alt).toBe("After class");
    expect(slides.at(-1)?.position).toBe(3);
  });

  it("drops the homepage slide when the album photo is deleted", async () => {
    const db = await createTestDb();
    await addUser(db, "ann");
    await addPhoto(db, "p1", "main");
    await appendHomeSlidePhoto(db, { groupId: "main", photoId: "p1", alt: "After class" });
    await deletePhoto(db, "main", "p1");
    const slides = await listHomeSlides(db, "main");
    expect(slides.some((slide) => slide.photoId === "p1")).toBe(false);
    expect(slides).toHaveLength(3);
  });

  it("keeps each group's stock separate", async () => {
    const db = await createTestDb();
    await db.insert(groups).values({ id: "other", name: "Other" });
    await addUser(db, "ann");
    await addPhoto(db, "p-other", "other");
    await appendHomeSlidePhoto(db, { groupId: "other", photoId: "p-other", alt: "Other group" });
    const main = await listHomeSlides(db, "main");
    const other = await listHomeSlides(db, "other");
    expect(main.some((slide) => slide.photoId === "p-other")).toBe(false);
    expect(other.at(-1)?.photoId).toBe("p-other");
    expect(await removeHomeSlide(db, "main", other[0]?.id ?? "")).toBe(false);
    expect(await listHomeSlides(db, "other")).toHaveLength(4);
  });
});
