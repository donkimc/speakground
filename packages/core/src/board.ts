import { type Role } from "./membership";

/** Board categories, like Karrot 모임's 게시판. Notices are for hosts and cohosts. */
export const POST_CATEGORIES = ["notice", "welcome", "free", "study"] as const;
export type PostCategory = (typeof POST_CATEGORIES)[number];

export const BOARD_TITLE_MAX = 40;
export const POST_TITLE_MAX = 100;
export const POST_BODY_MAX = 5000;
export const COMMENT_MAX = 1000;

const isHostTeam = (role: Role) => role === "host" || role === "cohost";

export function canPostIn(category: PostCategory, role: Role): boolean {
  return category !== "notice" || isHostTeam(role);
}

/** Only the author edits a post or comment. */
export function canEdit(actorId: string, authorId: string | null): boolean {
  return authorId !== null && authorId === actorId;
}

/** Authors remove their own posts and comments; hosts and cohosts remove any. */
export function canRemove(actor: { userId: string; role: Role }, authorId: string | null): boolean {
  return isHostTeam(actor.role) || canEdit(actor.userId, authorId);
}

/** A host-made board title, or why it can't be saved. */
export function cleanBoardTitle(
  title: string,
): { ok: true; title: string } | { ok: false; error: string } {
  const clean = title.trim().replace(/\s+/g, " ");
  if (!clean) return { ok: false, error: "Add a board title." };
  if (clean.length > BOARD_TITLE_MAX) {
    return { ok: false, error: `Keep the board title under ${BOARD_TITLE_MAX} characters.` };
  }
  return { ok: true, title: clean };
}

/** Trimmed post fields, or why they can't be saved. */
export function cleanPost(
  title: string,
  body: string,
): { ok: true; title: string; body: string } | { ok: false; error: string } {
  const cleanTitle = title.trim();
  const cleanBody = body.trim();
  if (!cleanTitle) return { ok: false, error: "Add a title." };
  if (cleanTitle.length > POST_TITLE_MAX) {
    return { ok: false, error: `Keep the title under ${POST_TITLE_MAX} characters.` };
  }
  if (!cleanBody) return { ok: false, error: "Write something first." };
  if (cleanBody.length > POST_BODY_MAX) {
    return { ok: false, error: `Keep posts under ${POST_BODY_MAX} characters.` };
  }
  return { ok: true, title: cleanTitle, body: cleanBody };
}

export function cleanComment(
  body: string,
): { ok: true; body: string } | { ok: false; error: string } {
  const clean = body.trim();
  if (!clean) return { ok: false, error: "Write a comment first." };
  if (clean.length > COMMENT_MAX) {
    return { ok: false, error: `Keep comments under ${COMMENT_MAX} characters.` };
  }
  return { ok: true, body: clean };
}
