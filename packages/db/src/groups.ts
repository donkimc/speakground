import { and, asc, eq, inArray } from "drizzle-orm";

import type { Database } from "./client";
import { groupMembers, groups, invites, joinQuestions, user } from "./schema";

export type GroupRow = typeof groups.$inferSelect;
export type MembershipRow = typeof groupMembers.$inferSelect;
export type JoinQuestionRow = typeof joinQuestions.$inferSelect;

export async function findGroup(db: Database, groupId: string): Promise<GroupRow | null> {
  const rows = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  return rows[0] ?? null;
}

/** The app runs one group today: the oldest one. */
export async function findPrimaryGroup(db: Database): Promise<GroupRow | null> {
  const rows = await db.select().from(groups).orderBy(asc(groups.createdAt)).limit(1);
  return rows[0] ?? null;
}

/** The group behind an invite code, so new members land in the group that invited them. */
export async function findGroupForInvite(db: Database, code: string): Promise<GroupRow | null> {
  const rows = await db
    .select({ group: groups })
    .from(invites)
    .innerJoin(groups, eq(invites.groupId, groups.id))
    .where(eq(invites.code, code))
    .limit(1);
  return rows[0]?.group ?? null;
}

/** The signed-in user's own membership. Most recent group first if there are several. */
export async function findMembershipForUser(
  db: Database,
  userId: string,
): Promise<(MembershipRow & { groupName: string }) | null> {
  const rows = await db
    .select({ membership: groupMembers, groupName: groups.name })
    .from(groupMembers)
    .innerJoin(groups, eq(groupMembers.groupId, groups.id))
    .where(eq(groupMembers.userId, userId))
    .orderBy(asc(groupMembers.appliedAt))
    .limit(1);
  const row = rows[0];
  return row ? { ...row.membership, groupName: row.groupName } : null;
}

export async function findMembership(
  db: Database,
  groupId: string,
  userId: string,
): Promise<MembershipRow | null> {
  const rows = await db
    .select()
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, userId)))
    .limit(1);
  return rows[0] ?? null;
}

/** First application only. A second call does not reset a reviewed membership. */
export async function createMembership(
  db: Database,
  input: { groupId: string; userId: string; status: string; joinAnswers: unknown },
) {
  await db
    .insert(groupMembers)
    .values({
      groupId: input.groupId,
      userId: input.userId,
      role: "member",
      status: input.status,
      joinAnswers: input.joinAnswers,
    })
    .onConflictDoNothing();
}

/** Members of one group with the given statuses, oldest application first. */
export async function listMembers(db: Database, groupId: string, statuses: readonly string[]) {
  return db
    .select({
      userId: groupMembers.userId,
      role: groupMembers.role,
      status: groupMembers.status,
      joinAnswers: groupMembers.joinAnswers,
      appliedAt: groupMembers.appliedAt,
      qrAuthorized: groupMembers.qrAuthorized,
      displayName: user.displayName,
      name: user.name,
    })
    .from(groupMembers)
    .innerJoin(user, eq(groupMembers.userId, user.id))
    .where(and(eq(groupMembers.groupId, groupId), inArray(groupMembers.status, [...statuses])))
    .orderBy(asc(groupMembers.appliedAt));
}

/** Approve or decline a pending application. Returns false if it was not pending. */
export async function reviewApplication(
  db: Database,
  input: { groupId: string; userId: string; reviewerId: string; status: "active" | "declined" },
): Promise<boolean> {
  const rows = await db
    .update(groupMembers)
    .set({ status: input.status, reviewedAt: new Date(), reviewedBy: input.reviewerId })
    .where(
      and(
        eq(groupMembers.groupId, input.groupId),
        eq(groupMembers.userId, input.userId),
        eq(groupMembers.status, "pending"),
      ),
    )
    .returning({ userId: groupMembers.userId });
  return rows.length > 0;
}

/** Change an active member's role or status. Callers check permissions first (core `canManage`). */
export async function updateMember(
  db: Database,
  input: { groupId: string; userId: string; role?: string; status?: string },
): Promise<boolean> {
  const rows = await db
    .update(groupMembers)
    .set({
      ...(input.role ? { role: input.role } : {}),
      ...(input.status ? { status: input.status } : {}),
    })
    .where(
      and(
        eq(groupMembers.groupId, input.groupId),
        eq(groupMembers.userId, input.userId),
        eq(groupMembers.status, "active"),
      ),
    )
    .returning({ userId: groupMembers.userId });
  return rows.length > 0;
}

export async function listJoinQuestions(db: Database, groupId: string) {
  return db
    .select()
    .from(joinQuestions)
    .where(eq(joinQuestions.groupId, groupId))
    .orderBy(asc(joinQuestions.position));
}

/** Replace the group's settings and join questions together. */
export async function saveGroupSettings(
  db: Database,
  input: {
    groupId: string;
    name: string;
    intro: string;
    joinMode: string;
    questions: { id: string; text: string; required: boolean }[];
  },
) {
  await db.transaction(async (tx) => {
    await tx
      .update(groups)
      .set({ name: input.name, intro: input.intro, joinMode: input.joinMode })
      .where(eq(groups.id, input.groupId));
    await tx.delete(joinQuestions).where(eq(joinQuestions.groupId, input.groupId));
    if (input.questions.length > 0) {
      await tx.insert(joinQuestions).values(
        input.questions.map((question, position) => ({
          id: question.id,
          groupId: input.groupId,
          position,
          text: question.text,
          required: question.required,
        })),
      );
    }
  });
}
