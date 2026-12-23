import { describe, expect, it } from "vitest";

import {
  pickStudyPractice,
  scoreStudyPractice,
  studyPracticeCountBounds,
  studyPracticeEvaluation,
  studyPracticeQuestionsByIds,
  writtenAnswerMatches,
} from "./study-practice";

const source = {
  vocabulary: [
    {
      term: "jet lag",
      meaning: { en: "Tiredness after a long flight.", ko: "시차로 인한 피로" },
      example: "I still have jet lag from my trip.",
    },
    {
      term: "boarding pass",
      meaning: { en: "A ticket that lets you get on a plane.", ko: "탑승권" },
      example: "Show your boarding pass at the gate.",
    },
    {
      term: "layover",
      meaning: { en: "A wait between two flights.", ko: "경유 대기" },
      example: "We had a long layover in Tokyo.",
    },
  ],
  idioms: [
    {
      term: "hit the road",
      meaning: { en: "Leave to start a journey.", ko: "길을 나서다" },
      example: "We hit the road before sunrise.",
    },
  ],
  quiz: [
    {
      term: "jet lag",
      question: "I still have __ after the flight.",
      options: ["jet lag", "layover", "gate", "delay"],
      answerIndex: 0,
    },
    {
      term: "layover",
      question: "Our __ in Tokyo lasted four hours.",
      options: ["boarding pass", "layover", "suitcase", "passport"],
      answerIndex: 1,
    },
  ],
};

describe("meetup practice", () => {
  it("caps the question count to the pack", () => {
    expect(studyPracticeCountBounds(source)).toEqual({ min: 3, max: 10 });
  });

  it("mixes match, quiz, and written questions", () => {
    const picked = pickStudyPractice(source, 6, () => 0.3);
    expect(picked).toHaveLength(6);
    const kinds = new Set(picked?.map((question) => question.kind));
    expect(kinds.has("match")).toBe(true);
    expect(kinds.has("quiz")).toBe(true);
    expect(kinds.has("written")).toBe(true);
  });

  it("rejects a count outside the bounds", () => {
    expect(pickStudyPractice(source, 2, () => 0.1)).toBeNull();
    expect(pickStudyPractice(source, 11, () => 0.1)).toBeNull();
  });

  it("scores match, quiz, and written answers", () => {
    const questions = studyPracticeQuestionsByIds(source, [
      "match:jet lag",
      "quiz:0",
      "written:jet lag",
    ]);
    expect(questions).not.toBeNull();
    const scored = scoreStudyPractice(questions ?? [], [
      "Tiredness after a long flight.",
      "jet lag",
      "Jet Lag",
    ]);
    expect(scored?.score).toBe(3);
    expect(writtenAnswerMatches("  jet lag. ", "jet lag")).toBe(true);
    expect(writtenAnswerMatches("delay", "jet lag")).toBe(false);
  });

  it("explains the result", () => {
    expect(studyPracticeEvaluation(9, 10).en).toMatch(/Great work/);
    expect(studyPracticeEvaluation(7, 10).en).toMatch(/Good work/);
    expect(studyPracticeEvaluation(3, 10).en).toMatch(/Keep practicing/);
  });
});
