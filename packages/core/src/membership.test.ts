import { describe, expect, it } from "vitest";

import { can, canManage, collectJoinAnswers, initialStatus } from "./membership";

describe("can", () => {
  it("lets members view and study but not review", () => {
    expect(can("member", "active", "group.view")).toBe(true);
    expect(can("member", "active", "study.use")).toBe(true);
    expect(can("member", "active", "members.review")).toBe(false);
  });

  it("lets cohosts review applications but not change roles", () => {
    expect(can("cohost", "active", "members.review")).toBe(true);
    expect(can("cohost", "active", "members.roles")).toBe(false);
    expect(can("cohost", "active", "group.settings")).toBe(false);
  });

  it("lets the host do everything", () => {
    expect(can("host", "active", "members.roles")).toBe(true);
    expect(can("host", "active", "group.settings")).toBe(true);
  });

  it("gives nothing to members who are not active", () => {
    expect(can("host", "pending", "group.view")).toBe(false);
    expect(can("member", "banned", "group.view")).toBe(false);
    expect(can("cohost", "left", "members.review")).toBe(false);
  });
});

describe("initialStatus", () => {
  it("activates invite joins and holds approval joins", () => {
    expect(initialStatus("invite")).toBe("active");
    expect(initialStatus("approval")).toBe("pending");
  });
});

describe("canManage", () => {
  const host = { userId: "h", role: "host" as const };
  const cohost = { userId: "c", role: "cohost" as const };
  const member = { userId: "m", role: "member" as const };

  it("lets the host manage anyone else", () => {
    expect(canManage(host, cohost)).toBe(true);
    expect(canManage(host, member)).toBe(true);
  });

  it("lets cohosts manage plain members only", () => {
    expect(canManage(cohost, member)).toBe(true);
    expect(canManage(cohost, host)).toBe(false);
    expect(canManage(cohost, { userId: "c2", role: "cohost" })).toBe(false);
  });

  it("never lets someone manage themselves", () => {
    expect(canManage(host, host)).toBe(false);
  });

  it("does not let members manage anyone", () => {
    expect(canManage(member, { userId: "m2", role: "member" })).toBe(false);
  });
});

describe("collectJoinAnswers", () => {
  const questions = [
    { id: "q1", text: "Why do you want to join?", required: true },
    { id: "q2", text: "Your English level?", required: false },
  ];

  it("keeps the question text with each answer", () => {
    expect(collectJoinAnswers(questions, { q1: "  To practice  ", q2: "" })).toEqual({
      ok: true,
      answers: [{ questionId: "q1", question: "Why do you want to join?", answer: "To practice" }],
    });
  });

  it("requires required answers", () => {
    expect(collectJoinAnswers(questions, { q2: "B1" })).toEqual({
      ok: false,
      error: "Answer every required question.",
    });
  });

  it("rejects long answers", () => {
    const result = collectJoinAnswers(questions, { q1: "a".repeat(501) });
    expect(result.ok).toBe(false);
  });

  it("ignores answers to unknown questions", () => {
    const result = collectJoinAnswers(questions, { q1: "Hi", other: "x" });
    expect(result.ok && result.answers).toHaveLength(1);
  });
});
