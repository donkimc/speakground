/**
 * Level bands used for content generation.
 *
 * The test group is mostly intermediate, so content is concentrated on
 * B1–B2 (three bands) with one edge band on each side for outliers.
 */
export const LEVEL_BANDS = ["A2", "B1", "B1+", "B2", "C1"] as const;

export type LevelBand = (typeof LEVEL_BANDS)[number];

export const SKILLS = ["grammar", "vocabulary", "reading", "listening", "writing"] as const;

export type Skill = (typeof SKILLS)[number];

/**
 * Rating scale: each band spans 100 rating points, starting at 1000 for A2.
 * A learner rated 1150 sits in the middle of B1.
 */
const BAND_WIDTH = 100;
const FIRST_BAND_FLOOR = 1000;

export function bandForRating(rating: number): LevelBand {
  const index = Math.floor((rating - FIRST_BAND_FLOOR) / BAND_WIDTH);
  const clamped = Math.min(Math.max(index, 0), LEVEL_BANDS.length - 1);
  return LEVEL_BANDS[clamped] as LevelBand;
}

/** Rating at the centre of a band, used as the starting point and as item difficulty. */
export function ratingForBand(band: LevelBand): number {
  return FIRST_BAND_FLOOR + LEVEL_BANDS.indexOf(band) * BAND_WIDTH + BAND_WIDTH / 2;
}

/** Where a member starts when nothing is stored and no skill ratings exist yet. */
export const DEFAULT_LEVEL: LevelBand = "B1";

export function isLevelBand(value: string): value is LevelBand {
  return (LEVEL_BANDS as readonly string[]).includes(value);
}

/**
 * Move at most one band after one finished quiz.
 * 75% or more correct moves up, under 50% moves down, and the middle stays.
 * A missing level starts at B1. The result never leaves A2–C1.
 */
export function adjustLevelFromScore(
  level: LevelBand | null | undefined,
  correct: number,
  total: number,
): LevelBand {
  const current = level ?? DEFAULT_LEVEL;
  if (
    !Number.isInteger(correct) ||
    !Number.isInteger(total) ||
    total < 1 ||
    correct < 0 ||
    correct > total
  ) {
    return current;
  }
  const index = LEVEL_BANDS.indexOf(current);
  const ratio = correct / total;
  if (ratio >= 0.75) {
    return LEVEL_BANDS[Math.min(index + 1, LEVEL_BANDS.length - 1)] ?? current;
  }
  if (ratio < 0.5) {
    return LEVEL_BANDS[Math.max(index - 1, 0)] ?? current;
  }
  return current;
}

/**
 * Move at most one band after one AI-voice conversation.
 * A missing level starts at B1. The result never leaves A2–C1.
 */
export function adjustLevelFromMove(
  level: LevelBand | null | undefined,
  move: "up" | "stay" | "down",
): LevelBand {
  const current = level ?? DEFAULT_LEVEL;
  const index = LEVEL_BANDS.indexOf(current);
  if (move === "up") return LEVEL_BANDS[Math.min(index + 1, LEVEL_BANDS.length - 1)] ?? current;
  if (move === "down") return LEVEL_BANDS[Math.max(index - 1, 0)] ?? current;
  return current;
}
