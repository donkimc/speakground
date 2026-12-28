import { and, desc, eq, isNotNull, isNull, type SQL, sql } from "drizzle-orm";

import type { Database } from "./client";
import { agentActions, agentTokens, groupMembers, groups, user } from "./schema";

export type AgentTokenRow = typeof agentTokens.$inferSelect;
export type AgentActionRow = typeof agentActions.$inferSelect;

type Usage = Pick<AgentTokenRow, "minuteStart" | "minuteCount" | "dayStart" | "dayCount">;

export async function insertAgentToken(
  db: Database,
  row: Pick<
    AgentTokenRow,
    "id" | "groupId" | "userId" | "name" | "scope" | "tokenHash" | "tokenPrefix" | "expiresAt"
  >,
) {
  await db.insert(agentTokens).values(row);
}

/** The token with its owner's profile and membership in the token's group. */
export async function findAgentTokenByHash(db: Database, tokenHash: string) {
  return findAgentToken(db, eq(agentTokens.tokenHash, tokenHash));
}

export async function findAgentTokenById(db: Database, groupId: string, id: string) {
  return findAgentToken(db, and(eq(agentTokens.groupId, groupId), eq(agentTokens.id, id)));
}

async function findAgentToken(db: Database, where: SQL | undefined) {
  const rows = await db
    .select({
      token: agentTokens,
      groupName: groups.name,
      owner: {
        name: user.name,
        displayName: user.displayName,
        showKorean: user.showKorean,
        consentedAt: user.consentedAt,
      },
      membership: {
        groupId: groupMembers.groupId,
        role: groupMembers.role,
        status: groupMembers.status,
      },
    })
    .from(agentTokens)
    .innerJoin(groups, eq(agentTokens.groupId, groups.id))
    .innerJoin(user, eq(agentTokens.userId, user.id))
    .leftJoin(
      groupMembers,
      and(
        eq(groupMembers.groupId, agentTokens.groupId),
        eq(groupMembers.userId, agentTokens.userId),
      ),
    )
    .where(where)
    .limit(1);
  return rows[0] ?? null;
}

export async function listAgentTokens(db: Database, groupId: string, limit = 30) {
  return db
    .select({
      id: agentTokens.id,
      userId: agentTokens.userId,
      name: agentTokens.name,
      scope: agentTokens.scope,
      tokenPrefix: agentTokens.tokenPrefix,
      expiresAt: agentTokens.expiresAt,
      lastUsedAt: agentTokens.lastUsedAt,
      revokedAt: agentTokens.revokedAt,
      createdAt: agentTokens.createdAt,
    })
    .from(agentTokens)
    .where(eq(agentTokens.groupId, groupId))
    .orderBy(desc(agentTokens.createdAt))
    .limit(limit);
}

export async function revokeAgentToken(db: Database, groupId: string, id: string, now: Date) {
  const rows = await db
    .update(agentTokens)
    .set({ revokedAt: now })
    .where(
      and(eq(agentTokens.groupId, groupId), eq(agentTokens.id, id), isNull(agentTokens.revokedAt)),
    )
    .returning({ id: agentTokens.id });
  return rows.length > 0;
}

/** Permanently delete a revoked token and its action history. Active tokens stay. */
export async function deleteRevokedAgentToken(db: Database, groupId: string, id: string) {
  const rows = await db
    .delete(agentTokens)
    .where(
      and(
        eq(agentTokens.groupId, groupId),
        eq(agentTokens.id, id),
        isNotNull(agentTokens.revokedAt),
      ),
    )
    .returning({ id: agentTokens.id });
  return rows.length > 0;
}

/** Count one call under a row lock. Returns false when `next` refuses the call. */
export async function recordAgentUse(
  db: Database,
  id: string,
  now: Date,
  next: (usage: Usage) => Usage | null,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const rows = await tx
      .select({
        minuteStart: agentTokens.minuteStart,
        minuteCount: agentTokens.minuteCount,
        dayStart: agentTokens.dayStart,
        dayCount: agentTokens.dayCount,
      })
      .from(agentTokens)
      .where(eq(agentTokens.id, id))
      .for("update");
    const usage = rows[0] ? next(rows[0]) : null;
    if (!usage) return false;
    await tx
      .update(agentTokens)
      .set({ ...usage, lastUsedAt: now })
      .where(eq(agentTokens.id, id));
    return true;
  });
}

/**
 * Reserve a write. When this token already used `requestId`, returns that earlier action.
 */
export async function startAgentAction(
  db: Database,
  row: Pick<AgentActionRow, "id" | "tokenId" | "groupId" | "tool" | "requestId">,
): Promise<{ started: true } | { started: false; existing: AgentActionRow | null }> {
  const inserted = await db
    .insert(agentActions)
    .values({ ...row, status: "pending" })
    .onConflictDoNothing({ target: [agentActions.tokenId, agentActions.requestId] })
    .returning({ id: agentActions.id });
  if (inserted.length > 0) return { started: true };
  if (row.requestId === null) return { started: false, existing: null };
  const existing = await db
    .select()
    .from(agentActions)
    .where(and(eq(agentActions.tokenId, row.tokenId), eq(agentActions.requestId, row.requestId)))
    .limit(1);
  return { started: false, existing: existing[0] ?? null };
}

/** Finish a write. A failed write releases its `requestId` so the agent can retry. */
export async function finishAgentAction(
  db: Database,
  id: string,
  outcome: { status: "ok"; targetId: string | null; result: unknown } | { status: "error" },
) {
  await db
    .update(agentActions)
    .set(
      outcome.status === "ok"
        ? { status: "ok", targetId: outcome.targetId, result: outcome.result }
        : { status: "error", requestId: null },
    )
    .where(eq(agentActions.id, id));
}

export async function listAgentActions(db: Database, groupId: string, limit = 20) {
  return db
    .select({
      id: agentActions.id,
      tool: agentActions.tool,
      status: agentActions.status,
      targetId: agentActions.targetId,
      createdAt: agentActions.createdAt,
      tokenName: agentTokens.name,
      uploadWaiting: sql<boolean>`coalesce(${agentActions.result} ->> 'status' = 'waiting_for_upload', false)`,
      uploadedPhotoId: sql<
        string | null
      >`case when ${agentActions.tool} = 'upload_photo' and ${agentActions.result} ->> 'kind' = 'photo' then ${agentActions.result} ->> 'id' else null end`,
    })
    .from(agentActions)
    .innerJoin(agentTokens, eq(agentActions.tokenId, agentTokens.id))
    .where(eq(agentActions.groupId, groupId))
    .orderBy(desc(agentActions.createdAt))
    .limit(limit);
}

/** An action by the request id of one token. */
export async function findAgentActionByRequest(
  db: Database,
  groupId: string,
  tokenId: string,
  requestId: string,
) {
  const rows = await db
    .select()
    .from(agentActions)
    .where(
      and(
        eq(agentActions.groupId, groupId),
        eq(agentActions.tokenId, tokenId),
        eq(agentActions.requestId, requestId),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}
