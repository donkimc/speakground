import { readFileSync } from "node:fs";

import { conversationReviewSchema } from "@fluentloop/ai";
import { describe, expect, it } from "vitest";

import { conversationReviewProblems } from "./conversation-review";

const gold = JSON.parse(
  readFileSync(new URL("../gold/conversation-review-cafe.json", import.meta.url), "utf8"),
) as { transcript: string; review: unknown };

const review = conversationReviewSchema.parse(gold.review);

describe("conversationReviewProblems", () => {
  it("passes the hand-checked cafe review", () => {
    expect(conversationReviewProblems(review, gold.transcript)).toEqual([]);
  });

  it("rejects a quote the group did not say", () => {
    const next = structuredClone(review);
    const [first] = next.expression.changes;
    if (!first) throw new Error("review has no expression changes");
    first.original = "this quote was invented";
    expect(conversationReviewProblems(next, gold.transcript)).toContain(
      "expression 0: quote is not in the transcript",
    );
  });

  it("rejects Korean missing from a Korean field", () => {
    const next = structuredClone(review);
    next.summary.ko = "English only";
    expect(conversationReviewProblems(next, gold.transcript)).toContain("summary.ko needs Hangul");
  });
});
