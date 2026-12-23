import { type CurriculumNode, curriculumNodes, type Topic, TOPICS } from "./curriculum";
import { bandForRating, DEFAULT_LEVEL, isLevelBand, type LevelBand } from "./levels";

/** Grammar and vocabulary questions in one daily practice set. */
export const PRACTICE_QUESTION_COUNT = 8;

/** Cap for the daily writing answer. Matches the placement writing limit. */
export const WRITING_MAX_LENGTH = 2000;

const PRACTICE_TIME_ZONE = "Asia/Seoul";

/** Calendar day for the shared set. Learners in Korea share one set per level. */
export function practiceDate(now: Date, timeZone = PRACTICE_TIME_ZONE): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Rotate the adult topics across the month so consecutive days are not the same. */
export function topicForDate(date: string): Topic {
  const day = Number(date.slice(-2));
  const index = Number.isInteger(day) && day > 0 ? (day - 1) % TOPICS.length : 0;
  return TOPICS[index] ?? "daily-life";
}

/**
 * Level for today's questions. With no placement ratings yet, start at B1,
 * the middle of the meetup group.
 */
export function levelForPractice(ratings: readonly number[]): LevelBand {
  if (ratings.length === 0) return DEFAULT_LEVEL;
  const mean = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
  return bandForRating(mean);
}

/**
 * The level a member sees. A band they set, or that a study quiz stored, wins.
 * Otherwise use skill ratings, which start at B1 when there are none.
 */
export function memberLevel(
  stored: string | null | undefined,
  ratings: readonly number[],
): LevelBand {
  if (stored && isLevelBand(stored)) return stored;
  return levelForPractice(ratings);
}

/** Grammar points in one day's set. Two keeps consecutive days from sharing a point. */
export const GRAMMAR_POINTS_PER_DAY = 2;

function dayNumber(date: string): number {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  if (![year, month, day].every((part) => Number.isInteger(part))) return 0;
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

/** Two grammar points for this Korea day, rotating so the next day uses the other pair. */
export function grammarForDate(level: LevelBand, date: string): CurriculumNode[] {
  const nodes = curriculumNodes({ level, skill: "grammar" });
  if (nodes.length <= GRAMMAR_POINTS_PER_DAY) return [...nodes];
  const pairCount = Math.floor(nodes.length / GRAMMAR_POINTS_PER_DAY);
  const start = (dayNumber(date) % pairCount) * GRAMMAR_POINTS_PER_DAY;
  return nodes.slice(start, start + GRAMMAR_POINTS_PER_DAY);
}

/** That day's grammar points, plus that day's topic vocabulary. */
export function practiceFocus(level: LevelBand, topic: Topic, date: string): CurriculumNode[] {
  return [
    ...grammarForDate(level, date),
    ...curriculumNodes({ level, skill: "vocabulary", topic }),
  ];
}

export function scorePractice(
  answerKey: readonly number[],
  answers: readonly number[],
): { correct: boolean[]; score: number } | null {
  if (answers.length !== answerKey.length || answerKey.length === 0) return null;
  if (answers.some((answer) => !Number.isInteger(answer) || answer < 0 || answer > 3)) return null;
  const correct = answerKey.map((key, index) => answers[index] === key);
  return { correct, score: correct.filter(Boolean).length };
}

/** Trim a writing answer, or say why it cannot be graded. */
export function acceptWriting(
  text: string,
): { ok: true; text: string } | { ok: false; reason: "empty" | "long" } {
  const trimmed = text.trim();
  if (trimmed.length === 0) return { ok: false, reason: "empty" };
  if (trimmed.length > WRITING_MAX_LENGTH) return { ok: false, reason: "long" };
  return { ok: true, text: trimmed };
}

/** A blank is spoken as the word "blank" so the question can be read aloud. */
export function spokenQuestion(question: string): string {
  return question.replace(/_{2,}/g, "blank");
}

/** Rubric points 0–5 become the 0–1 credit used by the skill rating. */
export function writingCredit(points: number): number | null {
  if (!Number.isInteger(points) || points < 0 || points > 5) return null;
  return points / 5;
}
