import { describe, expect, it } from "vitest";

import { hostStudyBriefPrompt } from "./study-brief";

describe("hostStudyBriefPrompt", () => {
  it("asks for instructions from the meetup contents, not a finished pack", () => {
    const prompt = hostStudyBriefPrompt({
      title: "Saturday cafe",
      topic: "Ordering coffee",
      description: "Practice asking for oat milk and paying separately.",
    });
    expect(prompt).toContain("Do not write the study pack itself.");
    expect(prompt).toContain("Saturday cafe");
    expect(prompt).toContain("Ordering coffee");
    expect(prompt).toContain("oat milk");
    expect(prompt).toContain("Reply with the instructions only");
    expect(prompt).toContain("A2");
    expect(prompt).toContain("C1");
    expect(prompt).not.toContain("B1–B2");
  });
});
