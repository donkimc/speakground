import { describe, expect, it } from "vitest";

import { AWAY_AFTER_MS, EMAIL_NOTICES_OFF, shouldSendEmail } from "./email-notices";

const now = new Date("2026-12-16T12:00:00Z");

describe("shouldSendEmail", () => {
  it("stays quiet when they opted out, even if they are away", () => {
    expect(shouldSendEmail(EMAIL_NOTICES_OFF, "group", null, now)).toBe(false);
  });

  it("sends a group note only after they have been away", () => {
    const prefs = { ...EMAIL_NOTICES_OFF, group: true };
    const recent = new Date(now.getTime() - AWAY_AFTER_MS + 1);
    const away = new Date(now.getTime() - AWAY_AFTER_MS);
    expect(shouldSendEmail(prefs, "group", recent, now)).toBe(false);
    expect(shouldSendEmail(prefs, "group", away, now)).toBe(true);
    expect(shouldSendEmail(prefs, "private", away, now)).toBe(false);
  });
});
