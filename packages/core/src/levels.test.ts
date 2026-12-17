import { describe, expect, it } from "vitest";

import {
  adjustLevelFromMove,
  adjustLevelFromScore,
  bandForRating,
  isLevelBand,
  LEVEL_BANDS,
  ratingForBand,
} from "./levels";

describe("level bands", () => {
  it("round-trips every band through its centre rating", () => {
    for (const band of LEVEL_BANDS) {
      expect(bandForRating(ratingForBand(band))).toBe(band);
    }
  });

  it("clamps ratings outside the scale to the edge bands", () => {
    expect(bandForRating(0)).toBe("A2");
    expect(bandForRating(5000)).toBe("C1");
  });

  it("places band boundaries on the lower band's floor", () => {
    expect(bandForRating(1099.9)).toBe("A2");
    expect(bandForRating(1100)).toBe("B1");
  });
});

describe("adjustLevelFromScore", () => {
  it("moves one band for a strong or weak quiz and stays on A2–C1", () => {
    expect(adjustLevelFromScore("B1", 6, 8)).toBe("B1+");
    expect(adjustLevelFromScore("B1", 8, 8)).toBe("B1+");
    expect(adjustLevelFromScore("B1", 5, 8)).toBe("B1");
    expect(adjustLevelFromScore("B1", 4, 8)).toBe("B1");
    expect(adjustLevelFromScore("B1", 3, 8)).toBe("A2");
    expect(adjustLevelFromScore("A2", 0, 8)).toBe("A2");
    expect(adjustLevelFromScore("C1", 8, 8)).toBe("C1");
    expect(adjustLevelFromScore(null, 8, 8)).toBe("B1+");
    expect(adjustLevelFromScore(undefined, 0, 8)).toBe("A2");
    expect(adjustLevelFromScore(null, 4, 8)).toBe("B1");
  });

  it("does not move on an unusable score", () => {
    expect(adjustLevelFromScore("B2", 1.5, 8)).toBe("B2");
    expect(adjustLevelFromScore("B2", 3, 0)).toBe("B2");
    expect(adjustLevelFromScore("B2", -1, 8)).toBe("B2");
    expect(adjustLevelFromScore(null, 9, 8)).toBe("B1");
  });

  it("moves one band after a voice conversation", () => {
    expect(adjustLevelFromMove("B1", "up")).toBe("B1+");
    expect(adjustLevelFromMove("B1", "stay")).toBe("B1");
    expect(adjustLevelFromMove("B1", "down")).toBe("A2");
    expect(adjustLevelFromMove("A2", "down")).toBe("A2");
    expect(adjustLevelFromMove("C1", "up")).toBe("C1");
    expect(adjustLevelFromMove(null, "stay")).toBe("B1");
  });

  it("recognizes only the bands this app uses", () => {
    expect(isLevelBand("B1")).toBe(true);
    expect(isLevelBand("B1+")).toBe(true);
    expect(isLevelBand("A1")).toBe(false);
    expect(isLevelBand("C2")).toBe(false);
  });
});
