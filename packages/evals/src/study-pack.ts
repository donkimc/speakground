import type { StudyPack } from "@fluentloop/ai";

const HANGUL = /[가-힣]/;
const BANNED = /\b(IELTS|TOEIC|TOEFL|OPIc)\b/i;

const key = (text: string) => text.trim().toLowerCase();

/**
 * Reasons a generated study pack must not be shown (evals E1, E2 structure, E4, E6).
 * Empty means the host can review it. Counts are already enforced by the schema.
 *
 * The hand-checked travel gold pack has no per-item band, and its words were
 * reviewed as one meetup set. These checks stay structural so that file is not
 * relabeled. New packs are asked to span A2–C1 in study-pack@3. Daily-practice
 * gold stays single-band because those sets are still generated per level.
 */
export function studyPackProblems(pack: StudyPack): string[] {
  const problems: string[] = [];
  const cards = [
    ...pack.vocabulary.map((card) => ({ ...card, kind: "vocabulary" })),
    ...pack.idioms.map((card) => ({ ...card, kind: "idiom" })),
  ];

  const english: string[] = [pack.intro.en];
  const korean: [string, string][] = [
    ["topicKo", pack.topicKo],
    ["intro.ko", pack.intro.ko],
  ];

  const terms = new Set<string>();
  for (const card of cards) {
    const label = `${card.kind} ${card.term}`;
    if (terms.has(key(card.term))) problems.push(`${label}: duplicate term`);
    terms.add(key(card.term));
    english.push(card.term, card.meaning.en, card.example);
    korean.push([`${label} meaning.ko`, card.meaning.ko]);
    if (card.meaning.en.toLowerCase().includes(key(card.term)) && card.term.length > 3) {
      problems.push(`${label}: definition uses the term itself`);
    }
  }

  pack.discussion.forEach((item, index) => {
    english.push(item.question, ...item.starters);
    korean.push([`discussion ${index} questionKo`, item.questionKo]);
  });

  let idiomQuestions = 0;
  const idiomTerms = new Set(pack.idioms.map((idiom) => key(idiom.term)));
  const quizQuestions = new Set<string>();
  pack.quiz.forEach((item, index) => {
    const label = `quiz ${index}`;
    english.push(item.question, ...item.options, item.explanation.en);
    korean.push([`${label} explanation.ko`, item.explanation.ko]);
    if (!terms.has(key(item.term))) problems.push(`${label}: term "${item.term}" is not a card`);
    if (idiomTerms.has(key(item.term))) idiomQuestions += 1;
    if ((item.question.match(/_{2,}/g) ?? []).length !== 1) {
      problems.push(`${label}: question needs exactly one blank`);
    }
    const options = item.options.map(key);
    if (new Set(options).size !== options.length) problems.push(`${label}: duplicate options`);
    if (quizQuestions.has(key(item.question))) problems.push(`${label}: duplicate question`);
    quizQuestions.add(key(item.question));
  });
  if (idiomQuestions < 3) problems.push(`quiz tests ${idiomQuestions} idioms; needs at least 3`);

  for (const [field, text] of korean) {
    if (!HANGUL.test(text)) problems.push(`${field} needs Hangul`);
  }
  if (english.some((text) => HANGUL.test(text))) problems.push("an English field contains Korean");
  if ([...english, ...korean.map(([, text]) => text)].some((text) => BANNED.test(text))) {
    problems.push("contains a banned exam name");
  }
  return problems;
}
