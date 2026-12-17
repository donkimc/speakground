import { and, asc, count, desc, eq, inArray, isNull } from "drizzle-orm";

import type { Database } from "./client";
import { comments, posts, user } from "./schema";

export type PostRow = typeof posts.$inferSelect;
export type CommentRow = typeof comments.$inferSelect;

const postColumns = {
  id: posts.id,
  groupId: posts.groupId,
  category: posts.category,
  title: posts.title,
  body: posts.body,
  pinned: posts.pinned,
  authorId: posts.authorId,
  createdAt: posts.createdAt,
  updatedAt: posts.updatedAt,
  authorDisplayName: user.displayName,
  authorName: user.name,
};

/** Live posts in the group, pinned first, then newest. Optionally one category. */
export async function listPosts(
  db: Database,
  groupId: string,
  category: string | null,
  limit = 50,
) {
  const rows = await db
    .select(postColumns)
    .from(posts)
    .leftJoin(user, eq(posts.authorId, user.id))
    .where(
      and(
        eq(posts.groupId, groupId),
        isNull(posts.deletedAt),
        category ? eq(posts.category, category) : undefined,
      ),
    )
    .orderBy(desc(posts.pinned), desc(posts.createdAt))
    .limit(limit);
  const counts = await countComments(
    db,
    rows.map((row) => row.id),
  );
  return rows.map((row) => ({ ...row, commentCount: counts.get(row.id) ?? 0 }));
}

async function countComments(db: Database, postIds: readonly string[]) {
  if (postIds.length === 0) return new Map<string, number>();
  const rows = await db
    .select({ postId: comments.postId, n: count() })
    .from(comments)
    .where(and(inArray(comments.postId, [...postIds]), isNull(comments.deletedAt)))
    .groupBy(comments.postId);
  return new Map(rows.map((row) => [row.postId, row.n]));
}

export async function findPost(db: Database, groupId: string, postId: string) {
  const rows = await db
    .select(postColumns)
    .from(posts)
    .leftJoin(user, eq(posts.authorId, user.id))
    .where(and(eq(posts.groupId, groupId), eq(posts.id, postId), isNull(posts.deletedAt)))
    .limit(1);
  return rows[0] ?? null;
}

/** The newest pinned notice, for Home. */
export async function findPinnedNotice(db: Database, groupId: string) {
  const rows = await db
    .select({ id: posts.id, title: posts.title, body: posts.body, createdAt: posts.createdAt })
    .from(posts)
    .where(
      and(
        eq(posts.groupId, groupId),
        eq(posts.category, "notice"),
        eq(posts.pinned, true),
        isNull(posts.deletedAt),
      ),
    )
    .orderBy(desc(posts.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

export async function insertPost(
  db: Database,
  input: {
    id: string;
    groupId: string;
    category: string;
    title: string;
    body: string;
    authorId: string;
  },
) {
  await db.insert(posts).values(input);
}

export async function updatePost(
  db: Database,
  groupId: string,
  postId: string,
  patch: Partial<Pick<PostRow, "title" | "body" | "pinned" | "deletedAt">>,
): Promise<boolean> {
  const rows = await db
    .update(posts)
    .set({ ...patch, ...(patch.title || patch.body ? { updatedAt: new Date() } : {}) })
    .where(and(eq(posts.groupId, groupId), eq(posts.id, postId), isNull(posts.deletedAt)))
    .returning({ id: posts.id });
  return rows.length > 0;
}

/** Comments on a post, oldest first, with deleted ones kept as placeholders. */
export async function listComments(db: Database, postId: string) {
  return db
    .select({
      id: comments.id,
      authorId: comments.authorId,
      body: comments.body,
      createdAt: comments.createdAt,
      deletedAt: comments.deletedAt,
      authorDisplayName: user.displayName,
      authorName: user.name,
    })
    .from(comments)
    .leftJoin(user, eq(comments.authorId, user.id))
    .where(eq(comments.postId, postId))
    .orderBy(asc(comments.createdAt), asc(comments.id));
}

export async function insertComment(
  db: Database,
  input: { id: string; postId: string; authorId: string; body: string },
) {
  await db.insert(comments).values(input);
}

/** A comment, only if its post belongs to the group. */
export async function findComment(db: Database, groupId: string, commentId: string) {
  const rows = await db
    .select({ comment: comments, postId: posts.id })
    .from(comments)
    .innerJoin(posts, eq(comments.postId, posts.id))
    .where(and(eq(posts.groupId, groupId), eq(comments.id, commentId)))
    .limit(1);
  return rows[0]?.comment ?? null;
}

export async function deleteComment(db: Database, commentId: string) {
  await db
    .update(comments)
    .set({ deletedAt: new Date() })
    .where(and(eq(comments.id, commentId), isNull(comments.deletedAt)));
}

/** Post titles and comment bodies by id, for the host's report list. */
export async function findReportedContent(
  db: Database,
  groupId: string,
  postIds: readonly string[],
  commentIds: readonly string[],
) {
  const [postRows, commentRows] = await Promise.all([
    postIds.length === 0
      ? []
      : db
          .select({
            id: posts.id,
            text: posts.title,
            deletedAt: posts.deletedAt,
            authorDisplayName: user.displayName,
            authorName: user.name,
          })
          .from(posts)
          .leftJoin(user, eq(posts.authorId, user.id))
          .where(and(eq(posts.groupId, groupId), inArray(posts.id, [...postIds]))),
    commentIds.length === 0
      ? []
      : db
          .select({
            id: comments.id,
            postId: comments.postId,
            text: comments.body,
            deletedAt: comments.deletedAt,
            authorDisplayName: user.displayName,
            authorName: user.name,
          })
          .from(comments)
          .innerJoin(posts, eq(comments.postId, posts.id))
          .leftJoin(user, eq(comments.authorId, user.id))
          .where(and(eq(posts.groupId, groupId), inArray(comments.id, [...commentIds]))),
  ]);
  return { posts: postRows, comments: commentRows };
}
