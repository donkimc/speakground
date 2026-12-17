import { and, asc, eq } from "drizzle-orm";

import type { Database } from "./client";
import { boards, groupMembers, memberInvites } from "./schema";

export async function findMemberInvite(db: Database, groupId: string, email: string) {
  const rows = await db
    .select()
    .from(memberInvites)
    .where(and(eq(memberInvites.groupId, groupId), eq(memberInvites.email, email)))
    .limit(1);
  return rows[0] ?? null;
}

export async function saveMemberInvite(
  db: Database,
  input: { id: string; groupId: string; email: string; nickname: string; createdBy: string },
) {
  await db
    .insert(memberInvites)
    .values(input)
    .onConflictDoUpdate({
      target: [memberInvites.groupId, memberInvites.email],
      set: { nickname: input.nickname },
    });
}

export async function setQrAuthorized(
  db: Database,
  input: { groupId: string; userId: string; authorized: boolean },
): Promise<boolean> {
  const rows = await db
    .update(groupMembers)
    .set({ qrAuthorized: input.authorized })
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

export async function listBoards(db: Database, groupId: string) {
  return db
    .select()
    .from(boards)
    .where(eq(boards.groupId, groupId))
    .orderBy(asc(boards.createdAt));
}

export async function insertBoard(
  db: Database,
  input: { id: string; groupId: string; title: string; createdBy: string },
) {
  await db.insert(boards).values(input);
}
