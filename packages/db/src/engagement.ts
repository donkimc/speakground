import { and, count, eq, inArray } from "drizzle-orm";

import type { Database } from "./client";
import { eventLikes, eventVisits, postLikes, postVisits } from "./schema";

export type EngagementCounts = {
  visitCount: number;
  likeCount: number;
  liked: boolean;
};

const empty = (): EngagementCounts => ({ visitCount: 0, likeCount: 0, liked: false });

function countById(rows: { id: string; n: number }[]): Map<string, number> {
  return new Map(rows.map((row) => [row.id, row.n]));
}

/** Visit and like totals for posts, plus whether this member liked each one. */
export async function loadPostEngagement(
  db: Database,
  groupId: string,
  postIds: readonly string[],
  userId: string,
): Promise<Map<string, EngagementCounts>> {
  const result = new Map(postIds.map((id) => [id, empty()]));
  if (postIds.length === 0) return result;
  const ids = [...postIds];
  const [visits, likes, mine] = await Promise.all([
    db
      .select({ id: postVisits.postId, n: count() })
      .from(postVisits)
      .where(and(eq(postVisits.groupId, groupId), inArray(postVisits.postId, ids)))
      .groupBy(postVisits.postId),
    db
      .select({ id: postLikes.postId, n: count() })
      .from(postLikes)
      .where(and(eq(postLikes.groupId, groupId), inArray(postLikes.postId, ids)))
      .groupBy(postLikes.postId),
    db
      .select({ id: postLikes.postId })
      .from(postLikes)
      .where(
        and(
          eq(postLikes.groupId, groupId),
          eq(postLikes.userId, userId),
          inArray(postLikes.postId, ids),
        ),
      ),
  ]);
  const visitMap = countById(visits);
  const likeMap = countById(likes);
  const liked = new Set(mine.map((row) => row.id));
  for (const id of ids) {
    result.set(id, {
      visitCount: visitMap.get(id) ?? 0,
      likeCount: likeMap.get(id) ?? 0,
      liked: liked.has(id),
    });
  }
  return result;
}

/** Visit and like totals for meetups, plus whether this member liked each one. */
export async function loadEventEngagement(
  db: Database,
  groupId: string,
  eventIds: readonly string[],
  userId: string,
): Promise<Map<string, EngagementCounts>> {
  const result = new Map(eventIds.map((id) => [id, empty()]));
  if (eventIds.length === 0) return result;
  const ids = [...eventIds];
  const [visits, likes, mine] = await Promise.all([
    db
      .select({ id: eventVisits.eventId, n: count() })
      .from(eventVisits)
      .where(and(eq(eventVisits.groupId, groupId), inArray(eventVisits.eventId, ids)))
      .groupBy(eventVisits.eventId),
    db
      .select({ id: eventLikes.eventId, n: count() })
      .from(eventLikes)
      .where(and(eq(eventLikes.groupId, groupId), inArray(eventLikes.eventId, ids)))
      .groupBy(eventLikes.eventId),
    db
      .select({ id: eventLikes.eventId })
      .from(eventLikes)
      .where(
        and(
          eq(eventLikes.groupId, groupId),
          eq(eventLikes.userId, userId),
          inArray(eventLikes.eventId, ids),
        ),
      ),
  ]);
  const visitMap = countById(visits);
  const likeMap = countById(likes);
  const liked = new Set(mine.map((row) => row.id));
  for (const id of ids) {
    result.set(id, {
      visitCount: visitMap.get(id) ?? 0,
      likeCount: likeMap.get(id) ?? 0,
      liked: liked.has(id),
    });
  }
  return result;
}

/** Post ids this member has already opened. */
export async function listVisitedPostIds(
  db: Database,
  groupId: string,
  userId: string,
  postIds: readonly string[],
): Promise<Set<string>> {
  if (postIds.length === 0) return new Set();
  const rows = await db
    .select({ id: postVisits.postId })
    .from(postVisits)
    .where(
      and(
        eq(postVisits.groupId, groupId),
        eq(postVisits.userId, userId),
        inArray(postVisits.postId, [...postIds]),
      ),
    );
  return new Set(rows.map((row) => row.id));
}

/** Meetup ids this member has already opened. */
export async function listVisitedEventIds(
  db: Database,
  groupId: string,
  userId: string,
  eventIds: readonly string[],
): Promise<Set<string>> {
  if (eventIds.length === 0) return new Set();
  const rows = await db
    .select({ id: eventVisits.eventId })
    .from(eventVisits)
    .where(
      and(
        eq(eventVisits.groupId, groupId),
        eq(eventVisits.userId, userId),
        inArray(eventVisits.eventId, [...eventIds]),
      ),
    );
  return new Set(rows.map((row) => row.id));
}

/** Record that this member opened the post. A second open does not add another read. */
export async function recordPostVisit(
  db: Database,
  row: { groupId: string; postId: string; userId: string },
) {
  await db.insert(postVisits).values(row).onConflictDoNothing();
}

/** Record that this member opened the meetup. A second open does not add another visit. */
export async function recordEventVisit(
  db: Database,
  row: { groupId: string; eventId: string; userId: string },
) {
  await db.insert(eventVisits).values(row).onConflictDoNothing();
}

/** Like the post, or remove the like if this member already liked it. */
export async function togglePostLike(
  db: Database,
  row: { groupId: string; postId: string; userId: string },
): Promise<boolean> {
  const existing = await db
    .select({ postId: postLikes.postId })
    .from(postLikes)
    .where(
      and(
        eq(postLikes.groupId, row.groupId),
        eq(postLikes.postId, row.postId),
        eq(postLikes.userId, row.userId),
      ),
    )
    .limit(1);
  if (existing[0]) {
    await db
      .delete(postLikes)
      .where(
        and(
          eq(postLikes.groupId, row.groupId),
          eq(postLikes.postId, row.postId),
          eq(postLikes.userId, row.userId),
        ),
      );
    return false;
  }
  await db.insert(postLikes).values(row).onConflictDoNothing();
  return true;
}

/** Like the meetup, or remove the like if this member already liked it. */
export async function toggleEventLike(
  db: Database,
  row: { groupId: string; eventId: string; userId: string },
): Promise<boolean> {
  const existing = await db
    .select({ eventId: eventLikes.eventId })
    .from(eventLikes)
    .where(
      and(
        eq(eventLikes.groupId, row.groupId),
        eq(eventLikes.eventId, row.eventId),
        eq(eventLikes.userId, row.userId),
      ),
    )
    .limit(1);
  if (existing[0]) {
    await db
      .delete(eventLikes)
      .where(
        and(
          eq(eventLikes.groupId, row.groupId),
          eq(eventLikes.eventId, row.eventId),
          eq(eventLikes.userId, row.userId),
        ),
      );
    return false;
  }
  await db.insert(eventLikes).values(row).onConflictDoNothing();
  return true;
}
