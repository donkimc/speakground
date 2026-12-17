import { describe, expect, it } from "vitest";

import { cleanNickname } from "./nickname";

describe("cleanNickname", () => {
  it("keeps English and Korean names", () => {
    expect(cleanNickname("  Mina Kim ")).toEqual({ ok: true, nickname: "Mina Kim" });
    expect(cleanNickname("민아")).toEqual({ ok: true, nickname: "민아" });
  });

  it("rejects symbols, emoji, and names that are too short", () => {
    expect(cleanNickname("M").ok).toBe(false);
    expect(cleanNickname("Mina!").ok).toBe(false);
    expect(cleanNickname("민아 🍊").ok).toBe(false);
  });
});
