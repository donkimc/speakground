import { describe, expect, it } from "vitest";

import {
  AGENT_CALLS_PER_DAY,
  AGENT_CALLS_PER_MINUTE,
  agentOwnerAllowed,
  agentPracticeDate,
  agentPracticeWrite,
  agentTokenActive,
  agentTokenExpiry,
  type AgentUsage,
  bearerToken,
  canUseAgentScope,
  canUseAgentTool,
  missingPracticeLevels,
  nextAgentUsage,
  practiceSourceLabel,
} from "./agent";

const now = new Date("2026-12-28T12:00:00Z");

describe("agent scopes", () => {
  it("keeps host and practice tools apart", () => {
    expect(canUseAgentTool("host", "create_event")).toBe(true);
    expect(canUseAgentTool("host", "publish_daily_practice")).toBe(false);
    expect(canUseAgentTool("practice", "publish_daily_practice")).toBe(true);
    expect(canUseAgentTool("practice", "send_message")).toBe(false);
  });

  it("limits daily practice to the main group", () => {
    expect(canUseAgentScope("practice", "main")).toBe(true);
    expect(canUseAgentScope("practice", "other")).toBe(false);
    expect(canUseAgentScope("host", "other")).toBe(true);
  });
});

describe("agent tokens", () => {
  it("stops working after expiry or revocation", () => {
    const expiresAt = agentTokenExpiry(now, 30);
    expect(agentTokenActive({ expiresAt, revokedAt: null }, now)).toBe(true);
    expect(agentTokenActive({ expiresAt, revokedAt: null }, expiresAt)).toBe(false);
    expect(agentTokenActive({ expiresAt, revokedAt: now }, now)).toBe(false);
  });

  it("needs an active host of the same group", () => {
    const host = { groupId: "main", role: "host", status: "active" };
    expect(agentOwnerAllowed("main", host)).toBe(true);
    expect(agentOwnerAllowed("main", { ...host, role: "cohost" })).toBe(false);
    expect(agentOwnerAllowed("main", { ...host, status: "banned" })).toBe(false);
    expect(agentOwnerAllowed("other", host)).toBe(false);
    expect(agentOwnerAllowed("main", null)).toBe(false);
  });

  it("reads only SpeakGround bearer tokens", () => {
    expect(bearerToken("Bearer sg_mcp_abc")).toBe("sg_mcp_abc");
    expect(bearerToken("Bearer other")).toBeNull();
    expect(bearerToken("sg_mcp_abc")).toBeNull();
    expect(bearerToken(null)).toBeNull();
  });

  it("limits calls per minute and per day", () => {
    let usage: AgentUsage = { minuteStart: null, minuteCount: 0, dayStart: null, dayCount: 0 };
    for (let i = 0; i < AGENT_CALLS_PER_MINUTE; i += 1) {
      const next = nextAgentUsage(usage, now);
      if (!next) throw new Error("limited too early");
      usage = next;
    }
    expect(nextAgentUsage(usage, now)).toBeNull();
    const later = new Date(now.getTime() + 60_000);
    expect(nextAgentUsage(usage, later)?.minuteCount).toBe(1);
    expect(nextAgentUsage({ ...usage, dayCount: AGENT_CALLS_PER_DAY }, later)).toBeNull();
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60_000);
    expect(nextAgentUsage({ ...usage, dayCount: AGENT_CALLS_PER_DAY }, tomorrow)?.dayCount).toBe(1);
  });
});

describe("agent daily practice", () => {
  it("defaults to tomorrow in Korea and accepts a week ahead", () => {
    expect(agentPracticeDate(undefined, now)).toEqual({
      ok: true,
      date: "2026-12-29",
      today: false,
    });
    expect(agentPracticeDate("2026-12-28", now)).toEqual({
      ok: true,
      date: "2026-12-28",
      today: true,
    });
    expect(agentPracticeDate("2027-01-04", now).ok).toBe(true);
    expect(agentPracticeDate("2027-01-05", now).ok).toBe(false);
    expect(agentPracticeDate("2026-12-27", now).ok).toBe(false);
    expect(agentPracticeDate("2026-02-31", now).ok).toBe(false);
  });

  it("never replaces today's set", () => {
    expect(agentPracticeWrite({ today: true, exists: false })).toBe("insert");
    expect(agentPracticeWrite({ today: true, exists: true })).toBe("refuse");
    expect(agentPracticeWrite({ today: false, exists: true })).toBe("replace");
  });

  it("names the source and the missing levels", () => {
    expect(practiceSourceLabel("mcp-import@1")).toBe("agent");
    expect(practiceSourceLabel("practice-set@2")).toBe("speakground");
    expect(missingPracticeLevels(["B1", "B2"])).toEqual(["A2", "B1+", "C1"]);
  });
});
