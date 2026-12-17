import {
  CONVERSATION_CONTENT_COUNT,
  CONVERSATION_EXPRESSION_COUNT,
  CONVERSATION_VOCABULARY_COUNT,
} from "@fluentloop/core";
import { z } from "zod";

import { loadPrompt } from "./prompts";

export const CONVERSATION_REVIEW_PROMPT_ID = "conversation-review@1";

const line = (max: number) => z.string().min(1).max(max);

const bilingual = (max: number) =>
  z.object({
    en: line(max),
    ko: line(max),
  });

const expressionChangeSchema = z.object({
  original: line(180),
  suggestion: line(180),
  note: bilingual(240),
});

const vocabularyWordSchema = z.object({
  term: line(60),
  meaning: bilingual(200),
  example: line(200),
  why: bilingual(240),
});

const contentIdeaSchema = z.object({
  point: bilingual(320),
});

export const conversationReviewSchema = z.object({
  summary: bilingual(900),
  expression: z.object({
    overview: bilingual(700),
    changes: z.array(expressionChangeSchema).length(CONVERSATION_EXPRESSION_COUNT),
  }),
  vocabulary: z.object({
    overview: bilingual(700),
    words: z.array(vocabularyWordSchema).length(CONVERSATION_VOCABULARY_COUNT),
  }),
  content: z.object({
    overview: bilingual(700),
    ideas: z.array(contentIdeaSchema).length(CONVERSATION_CONTENT_COUNT),
  }),
});

export type ConversationReview = z.infer<typeof conversationReviewSchema>;

export function conversationReviewSystemPrompt(): string {
  return loadPrompt(CONVERSATION_REVIEW_PROMPT_ID);
}

/**
 * The transcript stays inside tags so the model treats it as data.
 * A closing tag typed into the transcript cannot end the fence early.
 */
export function conversationReviewInput(input: {
  title: string;
  topic: string;
  transcript: string;
}): string {
  const transcript = input.transcript.replaceAll("</transcript>", "</ transcript>");
  return JSON.stringify({
    title: input.title,
    topic: input.topic.trim() || input.title,
    transcript: `<transcript>\n${transcript}\n</transcript>`,
  });
}
