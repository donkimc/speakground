import {
  canManage,
  cleanNickname,
  type JoinAnswer,
  type JoinMode,
  type JoinQuestion,
  type Role,
} from "@fluentloop/core";
import {
  deleteComment,
  deleteMessage,
  findGroup,
  findMembership,
  findMessagesInGroup,
  findPhotosInGroup,
  findReportedContent,
  listJoinQuestions,
  listMembers,
  listOpenReports,
  resolveReports,
  reviewApplication,
  saveGroupSettings,
  saveMemberInvite,
  setQrAuthorized,
  updateMember,
  updatePost,
} from "@fluentloop/db";

import { getDb } from "./db";
import type { Member } from "./member";
import { removePhotoFiles } from "./photos";

export type MemberSummary = {
  userId: string;
  name: string;
  role: Role;
  manageable: boolean;
  qrAuthorized: boolean;
};

export type Application = {
  userId: string;
  name: string;
  appliedAt: string;
  answers: JoinAnswer[];
};

export type GroupSettings = {
  name: string;
  intro: string;
  joinMode: JoinMode;
  questions: JoinQuestion[];
};

export type HostView = {
  applications: Application[];
  members: MemberSummary[];
  settings: GroupSettings | null;
};

function nameOf(row: { displayName: string | null; name: string }): string {
  return row.displayName?.trim() || row.name;
}

/** Everything on the host page. Settings only for people who may change them. */
export async function loadHostView(actor: Member, withSettings: boolean): Promise<HostView> {
  const db = getDb();
  const [pending, active] = await Promise.all([
    listMembers(db, actor.groupId, ["pending"]),
    listMembers(db, actor.groupId, ["active"]),
  ]);

  let settings: GroupSettings | null = null;
  if (withSettings) {
    const [group, questions] = await Promise.all([
      findGroup(db, actor.groupId),
      listJoinQuestions(db, actor.groupId),
    ]);
    if (group) {
      settings = {
        name: group.name,
        intro: group.intro,
        joinMode: group.joinMode === "approval" ? "approval" : "invite",
        questions: questions.map((q) => ({ id: q.id, text: q.text, required: q.required })),
      };
    }
  }

  return {
    applications: pending.map((row) => ({
      userId: row.userId,
      name: nameOf(row),
      appliedAt: row.appliedAt.toISOString(),
      answers: (row.joinAnswers as JoinAnswer[] | null) ?? [],
    })),
    members: active.map((row) => ({
      userId: row.userId,
      name: nameOf(row),
      role: row.role as Role,
      manageable: canManage(actor, { userId: row.userId, role: row.role as Role }),
      qrAuthorized: row.qrAuthorized,
    })),
    settings,
  };
}

export async function decideApplication(
  actor: Member,
  userId: string,
  decision: "approve" | "decline",
): Promise<boolean> {
  return reviewApplication(getDb(), {
    groupId: actor.groupId,
    userId,
    reviewerId: actor.userId,
    status: decision === "approve" ? "active" : "declined",
  });
}

/** Errors are learner-facing copy. */
export async function changeMember(
  actor: Member,
  userId: string,
  change: { role: Role } | { remove: true },
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const db = getDb();
  const target = await findMembership(db, actor.groupId, userId);
  if (!target || target.status !== "active") {
    return { ok: false, status: 404, error: "That person is not an active member." };
  }
  if (!canManage(actor, { userId, role: target.role as Role })) {
    return { ok: false, status: 403, error: "You can't change this member." };
  }
  const updated = await updateMember(db, {
    groupId: actor.groupId,
    userId,
    ...("role" in change ? { role: change.role } : { status: "banned" }),
  });
  return updated
    ? { ok: true }
    : { ok: false, status: 409, error: "That member changed. Reload and try again." };
}

export async function authorizeQr(
  actor: Member,
  userId: string,
  authorized: boolean,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const updated = await setQrAuthorized(getDb(), {
    groupId: actor.groupId,
    userId,
    authorized,
  });
  return updated
    ? { ok: true }
    : { ok: false, status: 404, error: "That person is not an active member." };
}

export async function inviteMember(
  actor: Member,
  email: string,
  nickname: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const cleaned = cleanNickname(nickname);
  if (!cleaned.ok) return { ok: false, status: 400, error: cleaned.error };
  const address = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    return { ok: false, status: 400, error: "Enter a valid email." };
  }
  await saveMemberInvite(getDb(), {
    id: crypto.randomUUID(),
    groupId: actor.groupId,
    email: address,
    nickname: cleaned.nickname,
    createdBy: actor.userId,
  });
  return { ok: true };
}

export async function updateGroupSettings(actor: Member, settings: GroupSettings) {
  await saveGroupSettings(getDb(), { groupId: actor.groupId, ...settings });
}

export type ReportItem = {
  targetKind: string;
  targetId: string;
  count: number;
  /** What was reported, as plain text, or null if it is already gone. */
  text: string | null;
  author: string | null;
  link: string | null;
};

/** Open reports grouped by what was reported. Messages show their text. */
export async function loadReports(actor: Member): Promise<ReportItem[]> {
  const db = getDb();
  const rows = await listOpenReports(db, actor.groupId);
  const grouped = new Map<string, ReportItem>();
  for (const row of rows) {
    const key = `${row.targetKind}:${row.targetId}`;
    const item = grouped.get(key) ?? {
      targetKind: row.targetKind,
      targetId: row.targetId,
      count: 0,
      text: null,
      author: null,
      link: null,
    };
    item.count += 1;
    grouped.set(key, item);
  }
  const items = [...grouped.values()];
  const messageIds = items
    .filter((item) => item.targetKind === "message")
    .map((item) => Number(item.targetId))
    .filter(Number.isSafeInteger);
  const messages = new Map(
    (await findMessagesInGroup(db, actor.groupId, messageIds)).map((m) => [String(m.id), m]),
  );
  const board = await findReportedContent(
    db,
    actor.groupId,
    items.filter((item) => item.targetKind === "post").map((item) => item.targetId),
    items.filter((item) => item.targetKind === "comment").map((item) => item.targetId),
  );
  const boardText = new Map(
    [
      ...board.posts.map((row) => ["post", row, `/board/${row.id}`] as const),
      ...board.comments.map((row) => ["comment", row, `/board/${row.postId}`] as const),
    ].map(([kind, row, link]) => [
      `${kind}:${row.id}`,
      {
        text: row.deletedAt ? null : row.text,
        author: row.authorDisplayName?.trim() || row.authorName || "Deleted member",
        link,
      },
    ]),
  );
  const reportedPhotos = new Map(
    (
      await findPhotosInGroup(
        db,
        actor.groupId,
        items.filter((item) => item.targetKind === "photo").map((item) => item.targetId),
      )
    ).map((row) => [row.id, row]),
  );
  for (const item of items) {
    if (item.targetKind === "photo") {
      const photo = reportedPhotos.get(item.targetId);
      if (!photo) continue;
      item.text = photo.deletedAt ? null : photo.caption || "(photo without a caption)";
      item.author = photo.uploaderDisplayName?.trim() || photo.uploaderName || "Deleted member";
      item.link = photo.deletedAt ? null : `/album/${photo.id}`;
    } else if (item.targetKind === "message") {
      const message = messages.get(item.targetId);
      if (!message) continue;
      item.text = message.body;
      item.author = message.author ?? "Deleted member";
      item.link = `/chat/${message.roomId}`;
    } else {
      Object.assign(item, boardText.get(`${item.targetKind}:${item.targetId}`) ?? {});
    }
  }
  return items;
}

/** Dismiss a report, or remove what was reported and close its reports. */
export async function handleReport(
  actor: Member,
  targetKind: string,
  targetId: string,
  action: "dismiss" | "remove",
): Promise<boolean> {
  const db = getDb();
  if (action === "remove" && targetKind === "message") {
    const id = Number(targetId);
    const [message] = Number.isSafeInteger(id)
      ? await findMessagesInGroup(db, actor.groupId, [id])
      : [];
    if (!message) return false;
    await deleteMessage(db, message.roomId, message.id);
  }
  if (action === "remove" && targetKind === "post") {
    await updatePost(db, actor.groupId, targetId, { deletedAt: new Date() });
  }
  if (action === "remove" && targetKind === "photo") {
    if (!(await removePhotoFiles(actor.groupId, targetId))) return false;
  }
  if (action === "remove" && targetKind === "comment") {
    const found = await findReportedContent(db, actor.groupId, [], [targetId]);
    if (found.comments.length === 0) return false;
    await deleteComment(db, targetId);
  }
  await resolveReports(db, actor.groupId, targetKind, targetId);
  return true;
}
