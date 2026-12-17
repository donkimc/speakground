import { describe, expect, it } from "vitest";

import { studyPackInput } from "./study-pack";

describe("studyPackInput", () => {
  it("sends a host brief as data and leaves it out when blank", () => {
    const withBrief = JSON.parse(
      studyPackInput("Cafes", {
        description: "Paying the bill",
        instructions: "Include oat milk and splitting the bill.",
      }),
    ) as {
      topic: string;
      description?: string;
      instructions?: string;
      learnerStart?: string;
      levelSpan?: string[];
    };
    expect(withBrief.topic).toBe("Cafes");
    expect(withBrief.description).toBe("Paying the bill");
    expect(withBrief.instructions).toContain("oat milk");
    expect(withBrief.learnerStart).toBe("B1");
    expect(withBrief.levelSpan).toEqual(["A2", "B1", "B1+", "B2", "C1"]);

    const alone = JSON.parse(studyPackInput("Cafes")) as {
      instructions?: string;
      level?: string;
    };
    expect(alone.instructions).toBeUndefined();
    expect(alone.level).toBeUndefined();
  });
});
