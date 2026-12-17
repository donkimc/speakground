import { and, asc, eq, isNotNull, isNull, or, sql } from "drizzle-orm";

import type { Database } from "./client";
import { groups, homeSlides, photos } from "./schema";

/** Generated homepage pictures. Public files, so they work with no photo bucket. */
export const HOME_SLIDE_STOCK = [
  {
    key: "cafe",
    position: 0,
    publicPath: "/home/study-cafe-table.jpg",
    alt: "A cafe table with coffee, an open notebook, and handouts",
  },
  {
    key: "notebooks",
    position: 1,
    publicPath: "/home/study-notebook-coffee.jpg",
    alt: "Notebooks, a blue mug, and handouts on a wooden cafe table",
  },
  {
    key: "window",
    position: 2,
    publicPath: "/home/study-handouts.jpg",
    alt: "Coffee and a blank notebook by a cafe window",
  },
] as const;

export function homeStockSlideId(groupId: string, key: string): string {
  return `home-stock-${groupId}-${key}`;
}

export type HomeSlideRow = {
  id: string;
  position: number;
  kind: string;
  publicPath: string | null;
  photoId: string | null;
  alt: string;
};

/** Inserts the three generated pictures once per group. Later removals stay removed. */
export async function ensureHomeSlides(db: Database, groupId: string): Promise<void> {
  const [group] = await db
    .select({ seeded: groups.homeStockSeeded })
    .from(groups)
    .where(eq(groups.id, groupId))
    .limit(1);
  if (!group || group.seeded) return;

  await db.transaction(async (tx) => {
    const [again] = await tx
      .select({ seeded: groups.homeStockSeeded })
      .from(groups)
      .where(eq(groups.id, groupId))
      .limit(1);
    if (!again || again.seeded) return;
    await tx
      .insert(homeSlides)
      .values(
        HOME_SLIDE_STOCK.map((slide) => ({
          id: homeStockSlideId(groupId, slide.key),
          groupId,
          position: slide.position,
          kind: "file",
          publicPath: slide.publicPath,
          photoId: null,
          alt: slide.alt,
        })),
      )
      .onConflictDoNothing();
    await tx.update(groups).set({ homeStockSeeded: true }).where(eq(groups.id, groupId));
  });
}

/** Oldest first. Soft-deleted meetup photos are skipped. */
export async function listHomeSlides(db: Database, groupId: string): Promise<HomeSlideRow[]> {
  await ensureHomeSlides(db, groupId);
  return db
    .select({
      id: homeSlides.id,
      position: homeSlides.position,
      kind: homeSlides.kind,
      publicPath: homeSlides.publicPath,
      photoId: homeSlides.photoId,
      alt: homeSlides.alt,
    })
    .from(homeSlides)
    .leftJoin(photos, eq(homeSlides.photoId, photos.id))
    .where(
      and(
        eq(homeSlides.groupId, groupId),
        or(eq(homeSlides.kind, "file"), and(isNotNull(photos.id), isNull(photos.deletedAt))),
      ),
    )
    .orderBy(asc(homeSlides.position), asc(homeSlides.createdAt));
}

/** Puts a stored meetup photo at the end of the group's homepage stock. */
export async function appendHomeSlidePhoto(
  db: Database,
  input: { groupId: string; photoId: string; alt: string },
): Promise<void> {
  await ensureHomeSlides(db, input.groupId);
  await db.transaction(async (tx) => {
    const [maxRow] = await tx
      .select({ value: sql<number>`coalesce(max(${homeSlides.position}), -1)::int` })
      .from(homeSlides)
      .where(eq(homeSlides.groupId, input.groupId));
    const position = Number(maxRow?.value ?? -1) + 1;
    await tx
      .insert(homeSlides)
      .values({
        id: crypto.randomUUID(),
        groupId: input.groupId,
        position,
        kind: "photo",
        photoId: input.photoId,
        publicPath: null,
        alt: input.alt,
      })
      .onConflictDoNothing();
  });
}

/** Drops one slide. The album photo, if any, stays. False when it is not in this group. */
export async function removeHomeSlide(
  db: Database,
  groupId: string,
  slideId: string,
): Promise<boolean> {
  const rows = await db
    .delete(homeSlides)
    .where(and(eq(homeSlides.groupId, groupId), eq(homeSlides.id, slideId)))
    .returning({ id: homeSlides.id });
  return rows.length > 0;
}
