import { readFileSync } from "node:fs";

import { talkStudySchema } from "@fluentloop/ai";
import { describe, expect, it } from "vitest";

import { talkStudyProblems } from "./talk-study";

const gold = JSON.parse(
  readFileSync(new URL("../gold/talk-study-cafe.json", import.meta.url), "utf8"),
) as { study: unknown };

const study = talkStudySchema.parse(gold.study);

describe("talkStudyProblems", () => {
  it("passes the hand-checked cafe note", () => {
    expect(talkStudyProblems(study)).toEqual([]);
  });

  it("rejects Korean missing from a Korean field", () => {
    const next = structuredClone(study);
    next.summary.ko = "Practice decaf.";
    expect(talkStudyProblems(next)).toContain("summary.ko needs Hangul");
  });
});
