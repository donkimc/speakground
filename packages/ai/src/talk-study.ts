import { z } from "zod";

import { loadPrompt } from "./prompts";

export const TALK_STUDY_PROMPT_ID = "talk-study@1";

const line = (max: number) => z.string().min(1).max(max);

export const talkStudySchema = z.object({
  move: z.enum(["up", "stay", "down"]),
  summary: z.object({
    en: line(500),
    ko: line(500),
  }),
  cards: z
    .array(
      z.object({
        term: line(60),
        meaningEn: line(200),
        meaningKo: line(200),
        example: line(200),
      }),
    )
    .length(3),
});

export type TalkStudy = z.infer<typeof talkStudySchema>;

export function talkStudySystemPrompt(): string {
  return loadPrompt(TALK_STUDY_PROMPT_ID);
}

/**
 * Pasted feedback stays inside tags so the model treats it as data.
 * A closing tag typed into the feedback cannot end the fence early.
 */
export function talkStudyInput(input: { topic: string; level: string; feedback: string }): string {
  const feedback = input.feedback.replaceAll("</feedback>", "</ feedback>");
  return JSON.stringify({
    topic: input.topic,
    level: input.level,
    feedback: `<feedback>\n${feedback}\n</feedback>`,
  });
}
