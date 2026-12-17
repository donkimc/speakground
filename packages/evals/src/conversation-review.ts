import type { ConversationReview } from "@fluentloop/ai";

const HANGUL = /[가-힣]/;
const BANNED = /\b(IELTS|TOEIC|TOEFL|OPIc)\b/i;

function compact(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9']+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Reasons a group conversation review must not be shown.
 * Expression quotes have to come from the transcript. Empty means it can be saved.
 */
export function conversationReviewProblems(
  review: ConversationReview,
  transcript: string,
): string[] {
  const problems: string[] = [];
  const source = compact(transcript);
  const english: string[] = [
    review.summary.en,
    review.expression.overview.en,
    review.vocabulary.overview.en,
    review.content.overview.en,
  ];
  const korean: [string, string][] = [
    ["summary.ko", review.summary.ko],
    ["expression.overview.ko", review.expression.overview.ko],
    ["vocabulary.overview.ko", review.vocabulary.overview.ko],
    ["content.overview.ko", review.content.overview.ko],
  ];

  const quotes = new Set<string>();
  review.expression.changes.forEach((change, index) => {
    const label = `expression ${index}`;
    const quote = compact(change.original);
    english.push(change.original, change.suggestion, change.note.en);
    korean.push([`${label} note.ko`, change.note.ko]);
    if (quote.length < 3) problems.push(`${label}: quote is too short`);
    else if (!source.includes(quote)) problems.push(`${label}: quote is not in the transcript`);
    if (quotes.has(quote)) problems.push(`${label}: duplicate quote`);
    quotes.add(quote);
    if (compact(change.original) === compact(change.suggestion)) {
      problems.push(`${label}: suggestion repeats the quote`);
    }
  });

  const terms = new Set<string>();
  review.vocabulary.words.forEach((word, index) => {
    const label = `vocabulary ${index}`;
    const term = compact(word.term);
    english.push(word.term, word.meaning.en, word.example, word.why.en);
    korean.push([`${label} meaning.ko`, word.meaning.ko], [`${label} why.ko`, word.why.ko]);
    if (terms.has(term)) problems.push(`${label}: duplicate term`);
    terms.add(term);
  });

  review.content.ideas.forEach((idea, index) => {
    english.push(idea.point.en);
    korean.push([`content ${index} point.ko`, idea.point.ko]);
  });

  for (const [field, text] of korean) {
    if (!HANGUL.test(text)) problems.push(`${field} needs Hangul`);
  }
  if (english.some((text) => HANGUL.test(text))) problems.push("an English field contains Korean");
  if ([...english, ...korean.map(([, text]) => text)].some((text) => BANNED.test(text))) {
    problems.push("contains a banned exam name");
  }
  return problems;
}
