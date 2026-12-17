/** Pasted transcript from a recording app. Long enough to be a conversation. */
export const TRANSCRIPT_MIN = 80;
export const TRANSCRIPT_MAX = 80_000;

/** Group review size. The prompt and the schema both use these counts. */
export const CONVERSATION_EXPRESSION_COUNT = 4;
export const CONVERSATION_VOCABULARY_COUNT = 4;
export const CONVERSATION_CONTENT_COUNT = 3;

export function normalizeTranscript(text: string): string {
  return text.replaceAll("\u0000", "").replaceAll("\r\n", "\n").trim();
}

/** Why a transcript cannot be reviewed. Null means it can be sent. */
export function transcriptProblem(text: string): "short" | "long" | null {
  const normalized = normalizeTranscript(text);
  if (normalized.length > TRANSCRIPT_MAX) return "long";
  if (normalized.length < TRANSCRIPT_MIN) return "short";
  return null;
}

/**
 * The review opens once the meetup has ended and was not cancelled.
 * `now` is passed in so the rule stays pure.
 */
export function conversationReviewOpen(
  event: { endsAt: Date; status: string },
  now: Date,
): boolean {
  return event.status !== "cancelled" && event.endsAt.getTime() <= now.getTime();
}
