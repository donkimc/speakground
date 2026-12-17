import type { TalkStudy } from "@fluentloop/ai";

const HANGUL = /[가-힣]/;
const BANNED = /\b(IELTS|TOEIC|TOEFL|OPIc)\b/i;

function compact(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9']+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Reasons a voice-feedback study note must not be saved. Empty means it can. */
export function talkStudyProblems(study: TalkStudy): string[] {
  const problems: string[] = [];
  const english = [study.summary.en];
  const korean: [string, string][] = [["summary.ko", study.summary.ko]];
  const terms = new Set<string>();
  study.cards.forEach((card, index) => {
    const term = compact(card.term);
    english.push(card.term, card.meaningEn, card.example);
    korean.push([`card ${index} meaning.ko`, card.meaningKo]);
    if (terms.has(term)) problems.push(`card ${index}: duplicate term`);
    terms.add(term);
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
