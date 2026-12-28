import {
  type GeneratedPracticeSet,
  type LlmProvider,
  PRACTICE_SET_PROMPT_ID,
  practiceSetInput,
  practiceSetSchema,
  practiceSetSystemPrompt,
} from "@fluentloop/ai";
import { type LevelBand, practiceFocus, type Topic } from "@fluentloop/core";

import { practiceSetProblems } from "./practice";

/** Generate one daily practice set that passes the checks. Shared by the web app and worker. */
export async function generatePracticeSet(
  provider: LlmProvider,
  level: LevelBand,
  topic: Topic,
  date: string,
): Promise<GeneratedPracticeSet & { model: string }> {
  const focus = practiceFocus(level, topic, date);
  let lastProblems: string[] = [];
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let result;
    try {
      result = await provider.generateStructured({
        tier: "strong",
        promptId: PRACTICE_SET_PROMPT_ID,
        system: practiceSetSystemPrompt(),
        input: practiceSetInput(level, topic, focus, date),
        schema: practiceSetSchema,
        reasoningEffort: "low",
        temperature: attempt === 0 ? 0.4 : 0.8,
      });
    } catch (error) {
      lastProblems = [error instanceof Error ? error.message : "generation failed"];
      continue;
    }
    const problems = practiceSetProblems(level, result.data.items, result.data.writing);
    console.info(
      JSON.stringify({
        job: "practice-set",
        level,
        topic,
        attempt,
        model: result.model,
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
        problems: problems.length,
      }),
    );
    if (problems.length === 0) {
      return { items: result.data.items, writing: result.data.writing, model: result.model };
    }
    lastProblems = problems;
  }
  console.error(JSON.stringify({ job: "practice-set", level, topic, problems: lastProblems }));
  throw new Error("Could not prepare today's questions. Try again.");
}
