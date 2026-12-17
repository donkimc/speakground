import {
  DEFAULT_LEVEL,
  LEVEL_BANDS,
  STUDY_DISCUSSION_COUNT,
  STUDY_IDIOM_COUNT,
  STUDY_QUIZ_COUNT,
  STUDY_VOCABULARY_COUNT,
} from "@fluentloop/core";
import { z } from "zod";

import { loadPrompt } from "./prompts";
import { bilingualSchema } from "./schemas";

export const STUDY_PACK_PROMPT_ID = "study-pack@3";

const studyCardSchema = z.object({
  term: z.string().min(1).max(80),
  meaning: bilingualSchema,
  example: z.string().min(1).max(300),
});

const studyIdiomSchema = studyCardSchema.extend({
  /** When the idiom fits, e.g. "casual; friends and coworkers". */
  usage: z.string().min(1).max(160),
});

const studyDiscussionSchema = z.object({
  question: z.string().min(1).max(240),
  questionKo: z.string().min(1).max(240),
  starters: z.array(z.string().min(1).max(120)).min(2).max(3),
});

const studyQuizSchema = z.object({
  /** The vocabulary or idiom term this question practices. */
  term: z.string().min(1).max(80),
  question: z.string().min(1).max(240),
  options: z.array(z.string().min(1).max(80)).length(4),
  answerIndex: z.number().int().min(0).max(3),
  explanation: bilingualSchema,
});

export const studyPackSchema = z.object({
  topicKo: z.string().min(1).max(80),
  intro: bilingualSchema,
  vocabulary: z.array(studyCardSchema).length(STUDY_VOCABULARY_COUNT),
  idioms: z.array(studyIdiomSchema).length(STUDY_IDIOM_COUNT),
  discussion: z.array(studyDiscussionSchema).length(STUDY_DISCUSSION_COUNT),
  quiz: z.array(studyQuizSchema).length(STUDY_QUIZ_COUNT),
});

export type StudyPack = z.infer<typeof studyPackSchema>;
export type StudyIdiom = z.infer<typeof studyIdiomSchema>;
export type StudyDiscussion = z.infer<typeof studyDiscussionSchema>;
export type StudyQuizQuestion = z.infer<typeof studyQuizSchema>;

export function studyPackSystemPrompt(): string {
  return loadPrompt(STUDY_PACK_PROMPT_ID);
}

/**
 * Topic and description are the meetup subject. `instructions`, when set, is the
 * host's brief and is passed as data. The system prompt decides how to follow it.
 */
export function studyPackInput(
  topic: string,
  options?: { description?: string; instructions?: string },
): string {
  const description = options?.description?.trim() ?? "";
  const instructions = options?.instructions?.trim() ?? "";
  return JSON.stringify({
    topic,
    ...(description ? { description } : {}),
    ...(instructions ? { instructions } : {}),
    learnerStart: DEFAULT_LEVEL,
    levelSpan: [...LEVEL_BANDS],
    counts: {
      vocabulary: STUDY_VOCABULARY_COUNT,
      idioms: STUDY_IDIOM_COUNT,
      discussion: STUDY_DISCUSSION_COUNT,
      quiz: STUDY_QUIZ_COUNT,
    },
  });
}
