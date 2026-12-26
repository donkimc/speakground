import {
  canEdit,
  canPostIn,
  canRemove,
  cleanComment,
  cleanPost,
  formatChatTime,
  type PostCategory,
} from "@fluentloop/core";
import {
  addReport,
  deleteComment,
  findComment,
  findPinnedNotice,
  findPost,
  insertComment,
  insertPost,
  listComments,
  listPosts,
  updatePost,
} from "@fluentloop/db";

import { getDb } from "./db";
import { markPostRead, postEngagement } from "./engagement";
import type { Member } from "./member";

export const CATEGORY_LABEL: Record<PostCategory, { en: string; ko: string }> = {
  notice: { en: "Notices", ko: "공지" },
  welcome: { en: "Welcome", ko: "가입인사" },
  free: { en: "Free talk", ko: "자유" },
  study: { en: "Study", ko: "공부" },
};

type Result<T = object> = ({ ok: true } & T) | { ok: false; status: number; error: string };

function authorName(row: { authorDisplayName: string | null; authorName: string | null }) {
  return row.authorDisplayName?.trim() || row.authorName || "Deleted member";
}

export type PostSummary = {
  id: string;
  category: PostCategory;
  title: string;
  preview: string;
  author: string;
  time: string;
  pinned: boolean;
  commentCount: number;
  visitCount: number;
  likeCount: number;
};

export async function loadPosts(
  member: Member,
  category: PostCategory | null,
  limit = 50,
): Promise<PostSummary[]> {
  const now = new Date();
  const rows = await listPosts(getDb(), member.groupId, category, limit);
  const engagement = await postEngagement(
    member,
    rows.map((row) => row.id),
  );
  return rows.map((row) => {
    const counts = engagement.get(row.id);
    return {
      id: row.id,
      category: row.category as PostCategory,
      title: row.title,
      preview: row.body.slice(0, 140),
      author: authorName(row),
      time: formatChatTime(row.createdAt, now),
      pinned: row.pinned,
      commentCount: row.commentCount,
      visitCount: counts?.visitCount ?? 0,
      likeCount: counts?.likeCount ?? 0,
    };
  });
}

export async function loadPinnedNotice(member: Member) {
  return findPinnedNotice(getDb(), member.groupId);
}

export type PostDetail = {
  id: string;
  category: PostCategory;
  title: string;
  body: string;
  author: string;
  time: string;
  edited: boolean;
  pinned: boolean;
  visitCount: number;
  likeCount: number;
  liked: boolean;
  canEdit: boolean;
  canRemove: boolean;
  canPin: boolean;
  mine: boolean;
  comments: {
    id: string;
    author: string;
    body: string | null;
    time: string;
    canRemove: boolean;
    mine: boolean;
  }[];
};

export async function loadPost(
  member: Member,
  postId: string,
  options?: { recordVisit?: boolean },
): Promise<PostDetail | null> {
  const db = getDb();
  const row = await findPost(db, member.groupId, postId);
  if (!row) return null;
  if (options?.recordVisit) await markPostRead(member, postId);
  const now = new Date();
  const [commentRows, engagement] = await Promise.all([
    listComments(db, row.id),
    postEngagement(member, [row.id]),
  ]);
  const counts = engagement.get(row.id);
  const isHostTeam = member.role === "host" || member.role === "cohost";
  return {
    id: row.id,
    category: row.category as PostCategory,
    title: row.title,
    body: row.body,
    author: authorName(row),
    time: formatChatTime(row.createdAt, now),
    edited: row.updatedAt.getTime() - row.createdAt.getTime() > 60_000,
    pinned: row.pinned,
    visitCount: counts?.visitCount ?? 0,
    likeCount: counts?.likeCount ?? 0,
    liked: counts?.liked ?? false,
    canEdit: canEdit(member.userId, row.authorId),
    canRemove: canRemove(member, row.authorId),
    canPin: isHostTeam,
    mine: row.authorId === member.userId,
    comments: commentRows.map((comment) => ({
      id: comment.id,
      author: authorName(comment),
      body: comment.deletedAt ? null : comment.body,
      time: formatChatTime(comment.createdAt, now),
      canRemove: !comment.deletedAt && canRemove(member, comment.authorId),
      mine: comment.authorId === member.userId,
    })),
  };
}

export async function createPost(
  member: Member,
  input: { category: PostCategory; title: string; body: string },
): Promise<Result<{ id: string }>> {
  if (!canPostIn(input.category, member.role)) {
    return { ok: false, status: 403, error: "Only hosts can post notices." };
  }
  const cleaned = cleanPost(input.title, input.body);
  if (!cleaned.ok) return { ok: false, status: 400, error: cleaned.error };
  const id = crypto.randomUUID();
  await insertPost(getDb(), {
    id,
    groupId: member.groupId,
    category: input.category,
    title: cleaned.title,
    body: cleaned.body,
    authorId: member.userId,
  });
  return { ok: true, id };
}

export async function editPost(
  member: Member,
  postId: string,
  input: { title: string; body: string },
): Promise<Result> {
  const post = await findPost(getDb(), member.groupId, postId);
  if (!post) return { ok: false, status: 404, error: "This post no longer exists." };
  if (!canEdit(member.userId, post.authorId)) {
    return { ok: false, status: 403, error: "You can only edit your own posts." };
  }
  const cleaned = cleanPost(input.title, input.body);
  if (!cleaned.ok) return { ok: false, status: 400, error: cleaned.error };
  await updatePost(getDb(), member.groupId, postId, { title: cleaned.title, body: cleaned.body });
  return { ok: true };
}

export async function setPinned(member: Member, postId: string, pinned: boolean): Promise<Result> {
  if (member.role !== "host" && member.role !== "cohost") {
    return { ok: false, status: 403, error: "Only hosts can pin posts." };
  }
  const updated = await updatePost(getDb(), member.groupId, postId, { pinned });
  return updated ? { ok: true } : { ok: false, status: 404, error: "This post no longer exists." };
}

export async function removePost(member: Member, postId: string): Promise<Result> {
  const post = await findPost(getDb(), member.groupId, postId);
  if (!post) return { ok: false, status: 404, error: "This post no longer exists." };
  if (!canRemove(member, post.authorId)) {
    return { ok: false, status: 403, error: "You can only delete your own posts." };
  }
  await updatePost(getDb(), member.groupId, postId, { deletedAt: new Date() });
  return { ok: true };
}

export async function addComment(member: Member, postId: string, body: string): Promise<Result> {
  const post = await findPost(getDb(), member.groupId, postId);
  if (!post) return { ok: false, status: 404, error: "This post no longer exists." };
  const cleaned = cleanComment(body);
  if (!cleaned.ok) return { ok: false, status: 400, error: cleaned.error };
  await insertComment(getDb(), {
    id: crypto.randomUUID(),
    postId,
    authorId: member.userId,
    body: cleaned.body,
  });
  return { ok: true };
}

export async function removeComment(member: Member, commentId: string): Promise<Result> {
  const comment = await findComment(getDb(), member.groupId, commentId);
  if (!comment || comment.deletedAt) {
    return { ok: false, status: 404, error: "That comment is already gone." };
  }
  if (!canRemove(member, comment.authorId)) {
    return { ok: false, status: 403, error: "You can only delete your own comments." };
  }
  await deleteComment(getDb(), commentId);
  return { ok: true };
}

export async function reportContent(
  member: Member,
  targetKind: "post" | "comment",
  targetId: string,
): Promise<Result> {
  const exists =
    targetKind === "post"
      ? await findPost(getDb(), member.groupId, targetId)
      : await findComment(getDb(), member.groupId, targetId);
  if (!exists) return { ok: false, status: 404, error: "That is already gone." };
  await addReport(getDb(), {
    groupId: member.groupId,
    targetKind,
    targetId,
    reporterId: member.userId,
    reason: "",
  });
  return { ok: true };
}
