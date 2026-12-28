import {
  AGENT_EXPIRY_DAYS,
  AGENT_SCOPES,
  AGENT_TOKEN_LIMIT,
  AGENT_TOKEN_NAME_MAX,
  agentTokenActive,
  agentTokenExpiry,
  canUseAgentScope,
  formatEventTime,
} from "@fluentloop/core";
import {
  deleteRevokedAgentToken,
  insertAgentToken,
  listAgentActions,
  listAgentTokens,
  revokeAgentToken,
} from "@fluentloop/db";
import { z } from "zod";

import { newAgentToken } from "./agent-auth";
import { getDb } from "./db";
import { loadWebEnv } from "./env";
import type { Member } from "./member";

export const agentTokenInputSchema = z.object({
  name: z.string().trim().min(1, "Give the connection a name.").max(AGENT_TOKEN_NAME_MAX),
  scope: z.enum(AGENT_SCOPES),
  expiresInDays: z.literal(AGENT_EXPIRY_DAYS),
});

export type AgentTokenItem = {
  id: string;
  name: string;
  scope: string;
  prefix: string;
  status: "active" | "expired" | "revoked";
  expires: string;
  lastUsed: string | null;
};

export type AgentActionItem = {
  id: string;
  tool: string;
  status: string;
  tokenName: string;
  when: string;
  link: string | null;
};

export type AgentConnectionsView = {
  endpoint: string;
  canUsePractice: boolean;
  tokens: AgentTokenItem[];
  actions: AgentActionItem[];
};

function actionLink(tool: string, targetId: string | null): string | null {
  if (!targetId) return null;
  if (tool === "create_post") return `/board/${targetId}`;
  if (tool === "publish_study_pack") return `/events/${targetId}/study`;
  if (tool === "create_event" || tool === "update_event" || tool === "save_handout") {
    return `/events/${targetId}`;
  }
  if (tool === "upload_pdf") return `/events/${targetId}`;
  if (tool === "update_photo_caption") return `/album/${targetId}`;
  return null;
}

export async function loadAgentConnections(member: Member): Promise<AgentConnectionsView> {
  const db = getDb();
  const now = new Date();
  const [tokens, actions] = await Promise.all([
    listAgentTokens(db, member.groupId),
    listAgentActions(db, member.groupId),
  ]);
  return {
    endpoint: new URL("/api/mcp", loadWebEnv().BETTER_AUTH_URL).toString(),
    canUsePractice: canUseAgentScope("practice", member.groupId),
    tokens: tokens.map((token) => ({
      id: token.id,
      name: token.name,
      scope: token.scope,
      prefix: token.tokenPrefix,
      status: token.revokedAt ? "revoked" : agentTokenActive(token, now) ? "active" : "expired",
      expires: formatEventTime(token.expiresAt),
      lastUsed: token.lastUsedAt ? formatEventTime(token.lastUsedAt) : null,
    })),
    actions: actions.map((action) => ({
      id: action.id,
      tool: action.uploadWaiting
        ? action.tool === "upload_pdf"
          ? "prepare_pdf_upload"
          : "prepare_photo_upload"
        : action.tool,
      status: action.status,
      tokenName: action.tokenName,
      when: formatEventTime(action.createdAt),
      link:
        action.status !== "ok"
          ? null
          : action.tool === "upload_photo"
            ? action.uploadedPhotoId
              ? `/album/${action.uploadedPhotoId}`
              : action.targetId
                ? `/events/${action.targetId}`
                : null
            : actionLink(action.tool, action.targetId),
    })),
  };
}

export async function createAgentToken(
  member: Member,
  input: z.infer<typeof agentTokenInputSchema>,
): Promise<{ ok: true; id: string; token: string } | { ok: false; status: number; error: string }> {
  if (!canUseAgentScope(input.scope, member.groupId)) {
    return { ok: false, status: 403, error: "Daily practice is not available for this group." };
  }
  const db = getDb();
  const now = new Date();
  const tokens = await listAgentTokens(db, member.groupId, 100);
  if (tokens.filter((token) => agentTokenActive(token, now)).length >= AGENT_TOKEN_LIMIT) {
    return { ok: false, status: 409, error: "Revoke an old connection first." };
  }
  const id = crypto.randomUUID();
  const { token, tokenHash, tokenPrefix } = newAgentToken();
  await insertAgentToken(db, {
    id,
    groupId: member.groupId,
    userId: member.userId,
    name: input.name,
    scope: input.scope,
    tokenHash,
    tokenPrefix,
    expiresAt: agentTokenExpiry(now, input.expiresInDays),
  });
  return { ok: true, id, token };
}

export async function removeAgentToken(member: Member, id: string): Promise<boolean> {
  return revokeAgentToken(getDb(), member.groupId, id, new Date());
}

export async function deleteRevokedToken(member: Member, id: string): Promise<boolean> {
  return deleteRevokedAgentToken(getDb(), member.groupId, id);
}
