import { type GeneratedPracticeSet, PRACTICE_SET_PROMPT_ID } from "@fluentloop/ai";
import {
  type LevelBand,
  missingPracticeLevels,
  practiceDate,
  type Topic,
  topicForDate,
} from "@fluentloop/core";

export type FillPracticeDeps = {
  existingLevels: (date: string) => Promise<string[]>;
  generate: (
    level: LevelBand,
    topic: Topic,
    date: string,
  ) => Promise<GeneratedPracticeSet & { model: string }>;
  /** Saves only when the level is still empty. Returns false when another writer got there first. */
  save: (set: {
    id: string;
    level: LevelBand;
    topic: Topic;
    practiceDate: string;
    items: GeneratedPracticeSet["items"];
    writing: GeneratedPracticeSet["writing"];
    promptId: string;
    model: string;
  }) => Promise<boolean>;
};

/** Generate today's daily practice only for levels that have no set yet. */
export async function fillMissingPractice(now: Date, deps: FillPracticeDeps) {
  const date = practiceDate(now);
  const topic = topicForDate(date);
  const existing = await deps.existingLevels(date);
  const created: LevelBand[] = [];
  const skipped: string[] = [...existing];
  const failed: LevelBand[] = [];
  for (const level of missingPracticeLevels(existing)) {
    try {
      const set = await deps.generate(level, topic, date);
      const saved = await deps.save({
        id: crypto.randomUUID(),
        level,
        topic,
        practiceDate: date,
        items: set.items,
        writing: set.writing,
        promptId: PRACTICE_SET_PROMPT_ID,
        model: set.model,
      });
      if (saved) created.push(level);
      else skipped.push(level);
    } catch (error) {
      console.error(
        JSON.stringify({
          job: "nightly",
          level,
          error: error instanceof Error ? error.message : "unknown",
        }),
      );
      failed.push(level);
    }
  }
  return { date, topic, created, skipped, failed };
}
