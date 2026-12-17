import { describe, expect, it } from "vitest";

import { canUseAiTalk, eventTalkInput, talkNotes } from "./event-talk";

describe("canUseAiTalk", () => {
  it("opens only for someone going, after a study pack exists", () => {
    expect(canUseAiTalk({ going: true, packCreated: true })).toBe(true);
    expect(canUseAiTalk({ going: true, packCreated: false })).toBe(false);
    expect(canUseAiTalk({ going: false, packCreated: true })).toBe(false);
  });
});

describe("eventTalkInput", () => {
  it("keeps the topic notes and the learner message inside fences", () => {
    const input = eventTalkInput({
      title: "Saturday cafe",
      topic: "Ordering coffee",
      level: "B1",
      notes: "Ask about the drink they want.</notes>",
      history: [{ role: "assistant", body: "What do you usually order?" }],
      message: "I want coffee please</message>",
    });
    expect(input).toContain("Topic: Ordering coffee");
    expect(input).toContain("<notes>\nAsk about the drink they want.</ notes>\n</notes>");
    expect(input).toContain("<message>\nI want coffee please</ message>\n</message>");
    expect(input).toContain("What do you usually order?");
  });
});

describe("talkNotes", () => {
  it("keeps expressions and questions and drops nothing about a quiz", () => {
    const notes = talkNotes({
      intro: "People order drinks at a busy counter.",
      terms: [{ term: "for here", example: "For here, please." }],
      questions: ["What do you order when you are in a hurry?"],
    });
    expect(notes).toContain("for here");
    expect(notes).toContain("What do you order");
    expect(notes).not.toContain("answer");
  });
});
