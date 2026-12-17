import { describe, expect, it } from "vitest";

import {
  conversationReviewOpen,
  TRANSCRIPT_MAX,
  TRANSCRIPT_MIN,
  transcriptProblem,
} from "./conversation-review";

const ended = {
  endsAt: new Date("2026-12-17T12:00:00Z"),
  status: "scheduled",
};

describe("conversationReviewOpen", () => {
  it("opens after the meetup ends", () => {
    expect(conversationReviewOpen(ended, new Date("2026-12-17T12:00:00Z"))).toBe(true);
  });

  it("stays closed while the meetup is still going", () => {
    expect(conversationReviewOpen(ended, new Date("2026-12-17T11:59:00Z"))).toBe(false);
  });

  it("stays closed when the meetup was cancelled", () => {
    expect(
      conversationReviewOpen({ ...ended, status: "cancelled" }, new Date("2026-12-18T12:00:00Z")),
    ).toBe(false);
  });
});

describe("transcriptProblem", () => {
  it("accepts a real conversation and ignores surrounding space", () => {
    const text = `  ${"We talked about coffee and seats. ".repeat(4)}`;
    expect(text.trim().length).toBeGreaterThanOrEqual(TRANSCRIPT_MIN);
    expect(transcriptProblem(text)).toBeNull();
  });

  it("rejects a few words and a transcript past the limit", () => {
    expect(transcriptProblem("too short")).toBe("short");
    expect(transcriptProblem("a".repeat(TRANSCRIPT_MAX + 1))).toBe("long");
  });
});
