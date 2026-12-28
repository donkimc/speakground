import { createGroqProvider, type LlmProvider } from "@fluentloop/ai";
import { CURRICULUM, LEVEL_BANDS, practiceDate } from "@fluentloop/core";
import { createDb, importDailySet, listDailySetsForDate } from "@fluentloop/db";
import { generatePracticeSet } from "@fluentloop/evals";

import { loadEnv } from "./env";
import { fillMissingPractice } from "./fill-practice";

/**
 * Nightly job entry point (Railway cron, 03:00 Korea time). Fills today's
 * daily practice levels that an agent has not already sent.
 */
const env = loadEnv();
const now = new Date();
const base = { job: "nightly", env: env.NODE_ENV, dryRun: env.DRY_RUN };

if (env.DRY_RUN || !env.DATABASE_URL || !env.GROQ_API_KEY) {
  console.info(
    JSON.stringify({
      ...base,
      date: practiceDate(now),
      levelBands: LEVEL_BANDS,
      curriculumNodes: CURRICULUM.length,
      status: "noop",
    }),
  );
} else {
  const db = createDb(env.DATABASE_URL);
  const provider: LlmProvider = createGroqProvider({
    apiKey: env.GROQ_API_KEY,
    fastModel: env.GROQ_FAST_MODEL,
    strongModel: env.GROQ_STRONG_MODEL,
  });
  try {
    const result = await fillMissingPractice(now, {
      existingLevels: async (date) => (await listDailySetsForDate(db, date)).map((r) => r.level),
      generate: (level, topic, date) => generatePracticeSet(provider, level, topic, date),
      save: async (set) => (await importDailySet(db, set, false)) !== null,
    });
    console.info(JSON.stringify({ ...base, ...result, status: "done" }));
    if (result.failed.length > 0) process.exitCode = 1;
  } finally {
    await db.$client.end();
  }
}
