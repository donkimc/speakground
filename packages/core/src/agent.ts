import { LEVEL_BANDS, type LevelBand } from "./levels";
import { can, type MemberStatus, type Role } from "./membership";
import { practiceDate } from "./practice";

/** Rules for AI agents that connect to SpeakGround over MCP. */

export const AGENT_SCOPES = ["host", "practice"] as const;
export type AgentScope = (typeof AGENT_SCOPES)[number];

export const AGENT_HOST_TOOLS = [
  "list_events",
  "get_event",
  "create_event",
  "update_event",
  "save_handout",
  "create_post",
  "send_message",
  "get_study_pack_spec",
  "publish_study_pack",
  "list_event_media",
  "upload_pdf",
  "upload_photo",
  "update_photo_caption",
  "get_upload_status",
] as const;

export const AGENT_PRACTICE_TOOLS = [
  "get_daily_practice_status",
  "get_daily_practice_spec",
  "publish_daily_practice",
] as const;

export type AgentTool = (typeof AGENT_HOST_TOOLS)[number] | (typeof AGENT_PRACTICE_TOOLS)[number];

export const AGENT_TOKEN_PREFIX = "sg_mcp_";
export const AGENT_TOKEN_NAME_MAX = 60;
export const AGENT_TOKEN_LIMIT = 10;
export const AGENT_EXPIRY_DAYS = [30, 90, 365] as const;
export const AGENT_CALLS_PER_MINUTE = 60;
export const AGENT_CALLS_PER_DAY = 2000;
/** A full handout is up to 80,000 characters, so leave room for multibyte text. */
export const AGENT_BODY_MAX_BYTES = 512 * 1024;
export const AGENT_IMPORT_PROMPT_ID = "mcp-import@1";
export const AGENT_PRACTICE_DAYS_AHEAD = 7;
/** Daily sets are shared by the whole site, so only the first group's host may write them. */
export const AGENT_PRACTICE_GROUP = "main";

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export function isAgentScope(value: string): value is AgentScope {
  return (AGENT_SCOPES as readonly string[]).includes(value);
}

export function agentToolsFor(scope: AgentScope): readonly AgentTool[] {
  return scope === "host" ? AGENT_HOST_TOOLS : AGENT_PRACTICE_TOOLS;
}

export function canUseAgentTool(scope: AgentScope, tool: string): boolean {
  return (agentToolsFor(scope) as readonly string[]).includes(tool);
}

export function canUseAgentScope(scope: AgentScope, groupId: string): boolean {
  return scope !== "practice" || groupId === AGENT_PRACTICE_GROUP;
}

export function agentTokenExpiry(now: Date, days: number): Date {
  return new Date(now.getTime() + days * DAY_MS);
}

export function agentTokenActive(
  token: { expiresAt: Date; revokedAt: Date | null },
  now: Date,
): boolean {
  return token.revokedAt === null && token.expiresAt.getTime() > now.getTime();
}

/** A token works only while its owner is still an active host of the token's group. */
export function agentOwnerAllowed(
  tokenGroupId: string,
  owner: { groupId: string; role: string; status: string } | null,
): boolean {
  if (!owner || owner.groupId !== tokenGroupId) return false;
  return can(owner.role as Role, owner.status as MemberStatus, "agent.manage");
}

/** The token from an `Authorization: Bearer` header, or null. */
export function bearerToken(header: string | null): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(header?.trim() ?? "");
  const token = match?.[1];
  if (!token || !token.startsWith(AGENT_TOKEN_PREFIX) || token.length > 200) return null;
  return token;
}

export type AgentUsage = {
  minuteStart: Date | null;
  minuteCount: number;
  dayStart: Date | null;
  dayCount: number;
};

/** Count one call. Returns null when the token is over its minute or day limit. */
export function nextAgentUsage(usage: AgentUsage, now: Date): AgentUsage | null {
  const roll = (start: Date | null, count: number, windowMs: number) =>
    start && now.getTime() - start.getTime() < windowMs
      ? { start, count: count + 1 }
      : { start: now, count: 1 };
  const minute = roll(usage.minuteStart, usage.minuteCount, MINUTE_MS);
  const day = roll(usage.dayStart, usage.dayCount, DAY_MS);
  if (minute.count > AGENT_CALLS_PER_MINUTE || day.count > AGENT_CALLS_PER_DAY) return null;
  return {
    minuteStart: minute.start,
    minuteCount: minute.count,
    dayStart: day.start,
    dayCount: day.count,
  };
}

function dayNumber(date: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const time = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== date) return null;
  return time / DAY_MS;
}

export function addPracticeDays(date: string, days: number): string {
  const day = dayNumber(date);
  if (day === null) throw new Error("Invalid practice date.");
  return new Date((day + days) * DAY_MS).toISOString().slice(0, 10);
}

/** Agents may prepare today through a week ahead. The default is tomorrow in Korea. */
export function agentPracticeDate(
  requested: string | undefined,
  now: Date,
): { ok: true; date: string; today: boolean } | { ok: false; error: string } {
  const today = practiceDate(now);
  const date = requested ?? addPracticeDays(today, 1);
  const target = dayNumber(date);
  const start = dayNumber(today);
  if (target === null || start === null) return { ok: false, error: "Use a date like 2027-01-31." };
  const ahead = target - start;
  if (ahead < 0 || ahead > AGENT_PRACTICE_DAYS_AHEAD) {
    return {
      ok: false,
      error: `Choose a date from ${today} to ${addPracticeDays(today, AGENT_PRACTICE_DAYS_AHEAD)}.`,
    };
  }
  return { ok: true, date, today: ahead === 0 };
}

/** Today's set may already be open for a learner, so only future sets can be replaced. */
export function agentPracticeWrite(input: {
  today: boolean;
  exists: boolean;
}): "insert" | "replace" | "refuse" {
  if (!input.exists) return "insert";
  return input.today ? "refuse" : "replace";
}

export function practiceSourceLabel(promptId: string): "agent" | "speakground" {
  return promptId.startsWith("mcp-import@") ? "agent" : "speakground";
}

export function missingPracticeLevels(existing: readonly string[]): LevelBand[] {
  const have = new Set(existing);
  return LEVEL_BANDS.filter((level) => !have.has(level));
}
