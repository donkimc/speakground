import { describe, expect, it } from "vitest";

import {
  canDeleteMessage,
  canUseRoom,
  cleanMessage,
  formatChatTime,
  rateLimited,
  resumeAfter,
} from "./chat";

describe("canUseRoom", () => {
  it("opens the group room to every member", () => {
    expect(canUseRoom("group", "member", null)).toBe(true);
  });

  it("opens event rooms to people going or waiting, and to hosts", () => {
    expect(canUseRoom("event", "member", "going")).toBe(true);
    expect(canUseRoom("event", "member", "waitlist")).toBe(true);
    expect(canUseRoom("event", "member", "cancelled")).toBe(false);
    expect(canUseRoom("event", "member", null)).toBe(false);
    expect(canUseRoom("event", "cohost", null)).toBe(true);
  });
});

describe("cleanMessage", () => {
  it("trims and keeps line breaks", () => {
    expect(cleanMessage("  hi\nthere \u0007 ")).toEqual({ ok: true, body: "hi\nthere" });
  });

  it("rejects empty and long messages", () => {
    expect(cleanMessage("   ").ok).toBe(false);
    expect(cleanMessage("a".repeat(1001)).ok).toBe(false);
    expect(cleanMessage("a".repeat(1000)).ok).toBe(true);
  });
});

describe("rateLimited", () => {
  it("stops at 20 messages a minute", () => {
    expect(rateLimited(19)).toBe(false);
    expect(rateLimited(20)).toBe(true);
  });
});

describe("canDeleteMessage", () => {
  it("lets authors and hosts delete", () => {
    expect(canDeleteMessage({ userId: "a", role: "member" }, "a")).toBe(true);
    expect(canDeleteMessage({ userId: "a", role: "member" }, "b")).toBe(false);
    expect(canDeleteMessage({ userId: "a", role: "member" }, null)).toBe(false);
    expect(canDeleteMessage({ userId: "h", role: "cohost" }, "b")).toBe(true);
  });
});

describe("resumeAfter", () => {
  it("takes the highest valid id", () => {
    expect(resumeAfter("12", "40", null)).toBe(40);
    expect(resumeAfter("abc", undefined, "-5")).toBe(0);
  });
});

describe("formatChatTime", () => {
  it("shows only the time for today in Korea", () => {
    const now = new Date("2026-12-14T14:00:00Z"); // 23:00 KST
    expect(formatChatTime(new Date("2026-12-14T10:05:00Z"), now)).toBe("7:05 PM");
    expect(formatChatTime(new Date("2026-12-12T10:05:00Z"), now)).toBe("Dec 12, 7:05 PM");
  });
});
