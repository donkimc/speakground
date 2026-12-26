/** A post or a meetup that members can open and like. */
export const ENGAGEMENT_TARGETS = ["post", "event"] as const;
export type EngagementTarget = (typeof ENGAGEMENT_TARGETS)[number];

/** Unique members who opened the page. */
export function formatVisitCount(count: number, target: EngagementTarget): string {
  const n = Math.max(0, Math.floor(count));
  if (target === "post") return n === 1 ? "1 read" : `${n} reads`;
  return n === 1 ? "1 visit" : `${n} visits`;
}

/** Members who liked the post or meetup. */
export function formatLikeCount(count: number): string {
  const n = Math.max(0, Math.floor(count));
  return n === 1 ? "1 like" : `${n} likes`;
}
