import { readFileSync } from "node:fs";

import { studyPackSchema } from "@fluentloop/ai";
import { describe, expect, it } from "vitest";

import { studyPackProblems } from "./study-pack";

const gold = studyPackSchema.parse(
  JSON.parse(readFileSync(new URL("../gold/study-pack-travel.json", import.meta.url), "utf8")),
);

describe("studyPackProblems", () => {
  it("passes the hand-checked gold pack", () => {
    expect(studyPackProblems(gold)).toEqual([]);
  });

  it("catches quiz questions about unknown terms and missing blanks", () => {
    const pack = structuredClone(gold);
    const [first] = pack.quiz;
    if (!first) throw new Error("gold pack has no quiz");
    first.term = "made up";
    first.question = "No blank here.";
    expect(studyPackProblems(pack)).toEqual([
      'quiz 0: term "made up" is not a card',
      "quiz 0: question needs exactly one blank",
    ]);
  });

  it("catches missing Korean and Korean in English fields", () => {
    const pack = structuredClone(gold);
    const [card] = pack.vocabulary;
    if (!card) throw new Error("gold pack has no vocabulary");
    card.meaning.ko = "no hangul";
    card.example = "공항에서 delay";
    const problems = studyPackProblems(pack);
    expect(problems).toContain(`vocabulary ${card.term} meaning.ko needs Hangul`);
    expect(problems).toContain("an English field contains Korean");
  });

  it("catches duplicate terms and banned names", () => {
    const pack = structuredClone(gold);
    const [a, b] = pack.vocabulary;
    if (!a || !b) throw new Error("gold pack needs two words");
    b.term = a.term.toUpperCase();
    pack.intro.en = "Practice for TOEIC.";
    const problems = studyPackProblems(pack);
    expect(problems).toContain(`vocabulary ${b.term}: duplicate term`);
    expect(problems).toContain("contains a banned exam name");
  });
});
