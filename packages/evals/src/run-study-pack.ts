import {
  createGroqProvider,
  STUDY_PACK_PROMPT_ID,
  studyPackInput,
  studyPackSchema,
  studyPackSystemPrompt,
} from "@fluentloop/ai";
import { z } from "zod";

import { loadLocalEnv } from "./local-env";
import { studyPackProblems } from "./study-pack";

/**
 * Eval run for the study-pack prompt: generates real packs for a few topics with
 * the strong model and runs the deterministic checks. Calls Groq.
 *   pnpm --filter @fluentloop/evals evals:study-pack ["Topic one" "Topic two"]
 */
loadLocalEnv();

const env = z
  .object({
    GROQ_API_KEY: z.string().min(1),
    GROQ_FAST_MODEL: z.string().min(1).default("openai/gpt-oss-20b"),
    GROQ_STRONG_MODEL: z.string().min(1).default("openai/gpt-oss-120b"),
  })
  .safeParse(process.env);
if (!env.success) {
  console.error("GROQ_API_KEY is required. Add it to .env first.");
  process.exit(1);
}

const provider = createGroqProvider({
  apiKey: env.data.GROQ_API_KEY,
  fastModel: env.data.GROQ_FAST_MODEL,
  strongModel: env.data.GROQ_STRONG_MODEL,
});

const topics = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ["Travel mishaps", "Working from home", "Korean food for foreigners"];

let passed = 0;
for (const topic of topics) {
  const started = Date.now();
  try {
    const result = await provider.generateStructured({
      tier: "strong",
      promptId: STUDY_PACK_PROMPT_ID,
      system: studyPackSystemPrompt(),
      input: studyPackInput(topic),
      schema: studyPackSchema,
      reasoningEffort: "low",
      temperature: 0.4,
    });
    const problems = studyPackProblems(result.data);
    if (problems.length === 0) passed += 1;
    console.info(
      JSON.stringify({
        topic,
        model: result.model,
        seconds: Math.round((Date.now() - started) / 1000),
        outputTokens: result.usage.outputTokens,
        problems,
        sample: {
          vocabulary: result.data.vocabulary.slice(0, 3).map((c) => `${c.term}: ${c.meaning.ko}`),
          idioms: result.data.idioms.map((c) => c.term),
          quiz: result.data.quiz[0]?.question,
        },
      }),
    );
  } catch (error) {
    console.info(
      JSON.stringify({
        topic,
        error: error instanceof Error ? error.message.slice(0, 300) : error,
      }),
    );
  }
}
console.info(`study-pack evals: ${passed}/${topics.length} packs passed the checks`);
if (passed < topics.length) process.exitCode = 1;
