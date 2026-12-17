import {
  findPrimaryGroup,
  HOME_SLIDE_STOCK,
  listHomeSlides,
  removeHomeSlide,
} from "@fluentloop/db";

import { getDb } from "./db";

export type HomeSlideView = {
  id: string;
  src: string;
  alt: string;
  kind: "file" | "photo";
};

/** Only the generated files under public/home. Rejects anything else stored by mistake. */
const PUBLIC_SRC = /^\/home\/[a-z0-9.-]+$/i;

export function fallbackHomeSlides(): HomeSlideView[] {
  return HOME_SLIDE_STOCK.map((slide) => ({
    id: slide.key,
    src: slide.publicPath,
    alt: slide.alt,
    kind: "file" as const,
  }));
}

export async function loadHomeSlides(groupId: string): Promise<HomeSlideView[]> {
  const rows = await listHomeSlides(getDb(), groupId);
  const slides: HomeSlideView[] = [];
  for (const row of rows) {
    if (row.kind === "file") {
      if (!row.publicPath || !PUBLIC_SRC.test(row.publicPath)) continue;
      slides.push({
        id: row.id,
        src: row.publicPath,
        alt: row.alt || "English meetup",
        kind: "file",
      });
    } else if (row.kind === "photo" && row.photoId) {
      slides.push({
        id: row.id,
        src: `/api/photos/${row.photoId}?size=thumb`,
        alt: row.alt || "Meetup photo",
        kind: "photo",
      });
    }
  }
  return slides;
}

/**
 * Same stock as the member home. Meetup photos stay behind the group login,
 * so the public page only shows slides that are files on disk.
 */
export async function loadPublicHomeSlides(): Promise<HomeSlideView[]> {
  try {
    const group = await findPrimaryGroup(getDb());
    if (!group) return fallbackHomeSlides();
    return (await loadHomeSlides(group.id)).filter((slide) => slide.kind === "file");
  } catch (error) {
    console.error("[home-slides]", error instanceof Error ? error.message : "unavailable");
    return fallbackHomeSlides();
  }
}

/** Member home, including meetup photos. Falls back to the three files if the table is missing. */
export async function loadMemberHomeSlides(groupId: string): Promise<HomeSlideView[]> {
  try {
    return await loadHomeSlides(groupId);
  } catch (error) {
    console.error("[home-slides]", error instanceof Error ? error.message : "unavailable");
    return fallbackHomeSlides();
  }
}

/** Host tools. Null when the stock table cannot be read, so Remove is not offered for stand-in slides. */
export async function loadHostHomeSlides(groupId: string): Promise<HomeSlideView[] | null> {
  try {
    return await loadHomeSlides(groupId);
  } catch (error) {
    console.error("[home-slides]", error instanceof Error ? error.message : "unavailable");
    return null;
  }
}

export async function removeHomepageSlide(groupId: string, slideId: string): Promise<boolean> {
  return removeHomeSlide(getDb(), groupId, slideId);
}
