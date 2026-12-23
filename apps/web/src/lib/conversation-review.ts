import {
  CONVERSATION_REVIEW_PROMPT_ID,
  type ConversationReview,
  conversationReviewInput,
  conversationReviewSchema,
  conversationReviewSystemPrompt,
} from "@fluentloop/ai";
import {
  can,
  conversationReviewOpen,
  formatEventTime,
  normalizeTranscript,
  transcriptProblem,
} from "@fluentloop/core";
import { findConversationReview, saveConversationReview } from "@fluentloop/db";
import { conversationReviewProblems } from "@fluentloop/evals";

import { getDb } from "./db";
import { visibleEvent } from "./events";
import { getGroq } from "./groq";
import type { Member } from "./member";

type Result<T = object> = ({ ok: true } & T) | { ok: false; status: number; error: string };

const TRANSCRIPT_ERROR = {
  short: "Paste more of the conversation. A few lines is not enough to review.",
  long: "This transcript is too long. Keep it under 80,000 characters.",
} as const;

export type ExpressionChangeView = {
  original: string;
  suggestion: string;
  noteEn: string;
  noteKo: string;
};

export type VocabularyWordView = {
  term: string;
  meaningEn: string;
  meaningKo: string;
  example: string;
  whyEn: string;
  whyKo: string;
};

export type ConversationReviewView = {
  eventId: string;
  title: string;
  topic: string;
  open: boolean;
  cancelled: boolean;
  canManage: boolean;
  review: {
    summaryEn: string;
    summaryKo: string;
    expressionOverviewEn: string;
    expressionOverviewKo: string;
    changes: ExpressionChangeView[];
    vocabularyOverviewEn: string;
    vocabularyOverviewKo: string;
    words: VocabularyWordView[];
    contentOverviewEn: string;
    contentOverviewKo: string;
    ideas: { en: string; ko: string }[];
    transcript: string;
    addedLabel: string;
    addedBy: string;
  } | null;
};

function toView(
  review: ConversationReview,
  row: {
    transcript: string;
    createdAt: Date;
    uploaderName: string | null;
    uploaderFallback: string | null;
  },
): ConversationReviewView["review"] {
  const addedBy = row.uploaderName?.trim() || row.uploaderFallback?.trim() || "";
  return {
    summaryEn: review.summary.en,
    summaryKo: review.summary.ko,
    expressionOverviewEn: review.expression.overview.en,
    expressionOverviewKo: review.expression.overview.ko,
    changes: review.expression.changes.map((change) => ({
      original: change.original,
      suggestion: change.suggestion,
      noteEn: change.note.en,
      noteKo: change.note.ko,
    })),
    vocabularyOverviewEn: review.vocabulary.overview.en,
    vocabularyOverviewKo: review.vocabulary.overview.ko,
    words: review.vocabulary.words.map((word) => ({
      term: word.term,
      meaningEn: word.meaning.en,
      meaningKo: word.meaning.ko,
      example: word.example,
      whyEn: word.why.en,
      whyKo: word.why.ko,
    })),
    contentOverviewEn: review.content.overview.en,
    contentOverviewKo: review.content.overview.ko,
    ideas: review.content.ideas.map((idea) => ({ en: idea.point.en, ko: idea.point.ko })),
    transcript: row.transcript,
    addedLabel: formatEventTime(row.createdAt),
    addedBy,
  };
}

export async function loadConversationReview(
  member: Member,
  eventId: string,
  now = new Date(),
): Promise<ConversationReviewView | null> {
  const db = getDb();
  const event = await visibleEvent(member, eventId);
  if (!event) return null;
  const canManage = can(member.role, "active", "events.manage");
  const row = await findConversationReview(db, member.groupId, eventId);
  const parsed = row ? conversationReviewSchema.safeParse(row.content) : null;
  return {
    eventId,
    title: event.title,
    topic: event.topic,
    open: conversationReviewOpen(event, now),
    cancelled: event.status === "cancelled",
    canManage,
    review: row && parsed?.success ? toView(parsed.data, row) : null,
  };
}

/** Turn a pasted transcript into one group review. Hosts and cohosts only, after the meetup. */
export async function createConversationReview(
  member: Member,
  eventId: string,
  transcript: string,
  now = new Date(),
): Promise<Result> {
  const db = getDb();
  const event = await visibleEvent(member, eventId);
  if (!event) return { ok: false, status: 404, error: "This event no longer exists." };
  if (!can(member.role, "active", "events.manage")) {
    return { ok: false, status: 403, error: "A host or cohost adds the transcript." };
  }
  if (event.status === "cancelled") {
    return { ok: false, status: 400, error: "Cancelled meetups do not get a conversation review." };
  }
  if (!conversationReviewOpen(event, now)) {
    return {
      ok: false,
      status: 400,
      error: "The conversation review opens after the meetup ends.",
    };
  }
  const problem = transcriptProblem(transcript);
  if (problem) return { ok: false, status: 400, error: TRANSCRIPT_ERROR[problem] };
  const text = normalizeTranscript(transcript);
  const provider = getGroq();
  if (!provider) {
    return { ok: false, status: 503, error: "Conversation reviews are not available yet." };
  }

  let lastProblems: string[] = [];
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let result;
    try {
      result = await provider.generateStructured({
        tier: "strong",
        promptId: CONVERSATION_REVIEW_PROMPT_ID,
        system: conversationReviewSystemPrompt(),
        input: conversationReviewInput({
          title: event.title,
          topic: event.topic,
          transcript: text,
        }),
        schema: conversationReviewSchema,
        reasoningEffort: "low",
        temperature: attempt === 0 ? 0.3 : 0.7,
      });
    } catch (error) {
      lastProblems = [error instanceof Error ? error.message : "generation failed"];
      continue;
    }
    const problems = conversationReviewProblems(result.data, text);
    console.info(
      JSON.stringify({
        job: "conversation-review",
        eventId,
        attempt,
        model: result.model,
        transcriptChars: text.length,
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
        problems: problems.length,
      }),
    );
    if (problems.length === 0) {
      await saveConversationReview(db, {
        eventId,
        groupId: member.groupId,
        transcript: text,
        content: result.data,
        promptId: CONVERSATION_REVIEW_PROMPT_ID,
        model: result.model,
        uploadedBy: member.userId,
      });
      return { ok: true };
    }
    lastProblems = problems;
  }
  console.error(JSON.stringify({ job: "conversation-review", eventId, problems: lastProblems }));
  return { ok: false, status: 502, error: "Could not review this conversation. Try again." };
}
