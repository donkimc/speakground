import { describe, expect, it } from "vitest";

import { canSeeMeetupStudy, entriesFromQuizMisses, entryFromCard, findCard } from "./study-pack";

const cards = [
  {
    term: "jet lag",
    meaning: { en: "Tiredness after a long flight.", ko: "시차로 인한 피로" },
    example: "I still have jet lag from my trip.",
  },
  {
    term: "Break the ice",
    meaning: { en: "Start a conversation with someone new.", ko: "어색한 분위기를 깨다" },
    example: "He told a joke to break the ice.",
  },
];

const quiz = [
  { term: "jet lag", question: "I have __ after the flight.", options: [], answerIndex: 0 },
  { term: "break the ice", question: "Let's __ first.", options: [], answerIndex: 0 },
  { term: "Jet lag", question: "My __ lasted a week.", options: [], answerIndex: 0 },
  { term: "unknown", question: "It is __.", options: [], answerIndex: 0 },
];

describe("study cards", () => {
  it("finds a card regardless of case", () => {
    expect(findCard(cards, "break the ice")?.term).toBe("Break the ice");
    expect(findCard(cards, "nothing")).toBeNull();
  });

  it("turns a card into a notebook entry", () => {
    const [first] = cards;
    expect(first && entryFromCard(first)).toEqual({
      term: "jet lag",
      meaningKo: "시차로 인한 피로",
      example: "I still have jet lag from my trip.",
    });
  });

  it("saves each missed term once and skips unknown terms", () => {
    const entries = entriesFromQuizMisses(quiz, [false, true, false, false], cards);
    expect(entries.map((entry) => entry.term)).toEqual(["jet lag"]);
  });
});

describe("canSeeMeetupStudy", () => {
  it("opens for someone going, or for a host preparing the pack", () => {
    expect(canSeeMeetupStudy({ going: true, canManage: false })).toBe(true);
    expect(canSeeMeetupStudy({ going: false, canManage: true })).toBe(true);
    expect(canSeeMeetupStudy({ going: false, canManage: false })).toBe(false);
  });
});
