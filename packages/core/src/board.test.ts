import { describe, expect, it } from "vitest";

import { canEdit, canPostIn, canRemove, cleanBoardTitle, cleanComment, cleanPost } from "./board";

describe("board permissions", () => {
  it("keeps notices for hosts and cohosts", () => {
    expect(canPostIn("notice", "member")).toBe(false);
    expect(canPostIn("notice", "cohost")).toBe(true);
    expect(canPostIn("welcome", "member")).toBe(true);
  });

  it("lets only authors edit", () => {
    expect(canEdit("a", "a")).toBe(true);
    expect(canEdit("a", "b")).toBe(false);
    expect(canEdit("a", null)).toBe(false);
  });

  it("lets authors and the host team remove", () => {
    expect(canRemove({ userId: "a", role: "member" }, "a")).toBe(true);
    expect(canRemove({ userId: "a", role: "member" }, "b")).toBe(false);
    expect(canRemove({ userId: "h", role: "host" }, "b")).toBe(true);
  });
});

describe("cleanBoardTitle", () => {
  it("keeps a host-written title", () => {
    expect(cleanBoardTitle("  Weekend photos  ")).toEqual({ ok: true, title: "Weekend photos" });
    expect(cleanBoardTitle("주말 사진")).toEqual({ ok: true, title: "주말 사진" });
  });

  it("rejects an empty title", () => {
    expect(cleanBoardTitle("   ").ok).toBe(false);
  });
});

describe("cleanPost and cleanComment", () => {
  it("trims and validates", () => {
    expect(cleanPost("  Hi  ", " Hello ")).toEqual({ ok: true, title: "Hi", body: "Hello" });
    expect(cleanPost("", "x").ok).toBe(false);
    expect(cleanPost("x", " ").ok).toBe(false);
    expect(cleanPost("x".repeat(101), "x").ok).toBe(false);
    expect(cleanComment(" ok ")).toEqual({ ok: true, body: "ok" });
    expect(cleanComment("x".repeat(1001)).ok).toBe(false);
  });
});
