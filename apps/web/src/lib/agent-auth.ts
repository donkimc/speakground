import { createHash, randomBytes } from "node:crypto";

import {
  AGENT_TOKEN_PREFIX,
  agentOwnerAllowed,
  type AgentScope,
  agentTokenActive,
  bearerToken,
  canUseAgentScope,
  isAgentScope,
  nextAgentUsage,
  type Role,
} from "@fluentloop/core";
import { findAgentTokenByHash, findAgentTokenById, recordAgentUse } from "@fluentloop/db";

import { getDb } from "./db";
import type { Member } from "./member";

export type Agent = {
  tokenId: string;
  scope: AgentScope;
  member: Member;
};

export type AgentGate = { ok: true; agent: Agent } | { ok: false; response: Response };

export function hashAgentToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newAgentToken(): { token: string; tokenHash: string; tokenPrefix: string } {
  const token = `${AGENT_TOKEN_PREFIX}${randomBytes(32).toString("base64url")}`;
  return {
    token,
    tokenHash: hashAgentToken(token),
    tokenPrefix: token.slice(0, AGENT_TOKEN_PREFIX.length + 6),
  };
}

function refuse(status: number, error: string, headers: Record<string, string> = {}): AgentGate {
  return { ok: false, response: Response.json({ error }, { status, headers }) };
}

/** Checks the bearer token on every MCP call and acts as the host who created it. */
export async function requireAgent(request: Request, now = new Date()): Promise<AgentGate> {
  const token = bearerToken(request.headers.get("authorization"));
  const found = token ? await findAgentTokenByHash(getDb(), hashAgentToken(token)) : null;
  return checkAgent(found, now);
}

/** Check the token behind a temporary upload link. */
export async function requireAgentById(
  groupId: string,
  tokenId: string,
  options: { countUse: boolean; now?: Date },
): Promise<AgentGate> {
  const found = await findAgentTokenById(getDb(), groupId, tokenId);
  return checkAgent(found, options.now ?? new Date(), options.countUse);
}

async function checkAgent(
  found: Awaited<ReturnType<typeof findAgentTokenByHash>>,
  now: Date,
  countUse = true,
): Promise<AgentGate> {
  const unauthorized = () =>
    refuse(401, "A valid SpeakGround token is required.", { "WWW-Authenticate": "Bearer" });
  const db = getDb();
  if (!found || !agentTokenActive(found.token, now)) return unauthorized();

  const { scope, groupId, userId, id } = found.token;
  if (
    !isAgentScope(scope) ||
    !canUseAgentScope(scope, groupId) ||
    !found.owner.consentedAt ||
    !found.membership ||
    !agentOwnerAllowed(groupId, found.membership)
  ) {
    return refuse(403, "This token's owner is no longer an active host.");
  }

  if (countUse && !(await recordAgentUse(db, id, now, (usage) => nextAgentUsage(usage, now)))) {
    return refuse(429, "Too many requests. Try again later.", { "Retry-After": "60" });
  }

  return {
    ok: true,
    agent: {
      tokenId: id,
      scope,
      member: {
        userId,
        displayName: found.owner.displayName?.trim() || found.owner.name,
        showKorean: found.owner.showKorean !== false,
        groupId,
        groupName: found.groupName,
        role: found.membership.role as Role,
      },
    },
  };
}
