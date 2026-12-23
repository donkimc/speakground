import { notebookKey } from "./notebook";
import type { StudyCard, StudyQuizItem } from "./study-pack";

/** How many mixed questions a meetup practice session can use. */
export const STUDY_PRACTICE_MIN = 3;
export const STUDY_PRACTICE_MAX = 20;

export const STUDY_PRACTICE_KINDS = ["match", "quiz", "written"] as const;
export type StudyPracticeKind = (typeof STUDY_PRACTICE_KINDS)[number];

export type StudyPracticeCard = Pick<StudyCard, "term" | "example"> & {
  meaning: { en: string; ko: string };
};

export type StudyPracticeQuizItem = StudyQuizItem & {
  explanation?: { en: string; ko: string };
};

export type StudyPracticeSource = {
  vocabulary: readonly StudyPracticeCard[];
  idioms: readonly StudyPracticeCard[];
  quiz: readonly StudyPracticeQuizItem[];
};

export type StudyPracticeQuestion = {
  id: string;
  kind: StudyPracticeKind;
  prompt: string;
  options: string[];
  answer: string;
  explanationEn: string;
  explanationKo: string;
  term: string;
};

export type StudyPracticePublicQuestion = {
  id: string;
  kind: StudyPracticeKind;
  prompt: string;
  options: string[];
};

export type StudyPracticeReview = {
  id: string;
  kind: StudyPracticeKind;
  prompt: string;
  given: string;
  answer: string;
  correct: boolean;
  explanationEn: string;
  explanationKo: string;
  term: string;
};

function cardsOf(source: StudyPracticeSource): StudyPracticeCard[] {
  return [...source.vocabulary, ...source.idioms];
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const current = next[i];
    const swap = next[j];
    if (current === undefined || swap === undefined) continue;
    next[i] = swap;
    next[j] = current;
  }
  return next;
}

function uniqueMeanings(cards: readonly StudyPracticeCard[], except: string): string[] {
  const seen = new Set<string>([except]);
  const meanings: string[] = [];
  for (const card of cards) {
    if (seen.has(card.meaning.en)) continue;
    seen.add(card.meaning.en);
    meanings.push(card.meaning.en);
  }
  return meanings;
}

function blankExample(example: string, term: string): string | null {
  const at = example.toLowerCase().indexOf(term.toLowerCase());
  if (at < 0) return null;
  return `${example.slice(0, at)}____${example.slice(at + term.length)}`;
}

/** Fold case, spaces, and punctuation so a typed word can match the card. */
export function normalizeWrittenAnswer(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, "")
    .replace(/\s+/g, " ");
}

export function writtenAnswerMatches(given: string, expected: string): boolean {
  const left = normalizeWrittenAnswer(given);
  const right = normalizeWrittenAnswer(expected);
  return left.length > 0 && left === right;
}

function matchQuestion(
  card: StudyPracticeCard,
  cards: readonly StudyPracticeCard[],
  random: () => number,
): StudyPracticeQuestion {
  const distractors = shuffle(uniqueMeanings(cards, card.meaning.en), random).slice(0, 3);
  return {
    id: `match:${notebookKey(card.term)}`,
    kind: "match",
    prompt: card.term,
    options: shuffle([card.meaning.en, ...distractors], random),
    answer: card.meaning.en,
    explanationEn: card.example,
    explanationKo: card.meaning.ko,
    term: card.term,
  };
}

function quizQuestion(
  item: StudyPracticeQuizItem,
  index: number,
  random: () => number,
): StudyPracticeQuestion {
  const answer = item.options[item.answerIndex] ?? "";
  return {
    id: `quiz:${index}`,
    kind: "quiz",
    prompt: item.question,
    options: shuffle(item.options, random),
    answer,
    explanationEn: item.explanation?.en ?? item.question,
    explanationKo: item.explanation?.ko ?? "",
    term: item.term,
  };
}

function writtenQuestion(card: StudyPracticeCard): StudyPracticeQuestion {
  const blank = blankExample(card.example, card.term);
  return {
    id: `written:${notebookKey(card.term)}`,
    kind: "written",
    prompt: blank ?? card.meaning.en,
    options: [],
    answer: card.term,
    explanationEn: card.example,
    explanationKo: card.meaning.ko,
    term: card.term,
  };
}

/** Every match, quiz, and written item this pack can ask. */
export function studyPracticePool(
  source: StudyPracticeSource,
  random: () => number = Math.random,
): StudyPracticeQuestion[] {
  const cards = cardsOf(source);
  return [
    ...cards.map((card) => matchQuestion(card, cards, random)),
    ...source.quiz.map((item, index) => quizQuestion(item, index, random)),
    ...cards.map((card) => writtenQuestion(card)),
  ];
}

export function studyPracticeCountBounds(source: StudyPracticeSource): {
  min: number;
  max: number;
} {
  const max = Math.min(STUDY_PRACTICE_MAX, studyPracticePool(source, () => 0).length);
  return { min: Math.min(STUDY_PRACTICE_MIN, max), max };
}

function takeKind(
  pool: StudyPracticeQuestion[],
  kind: StudyPracticeKind,
  used: Set<string>,
): StudyPracticeQuestion | null {
  const next = pool.find((question) => question.kind === kind && !used.has(question.id));
  if (!next) return null;
  used.add(next.id);
  return next;
}

/**
 * Mix match, quiz, and written questions. Count must sit inside
 * `studyPracticeCountBounds`. Returns null when the pack cannot make that set.
 */
export function pickStudyPractice(
  source: StudyPracticeSource,
  count: number,
  random: () => number = Math.random,
): StudyPracticeQuestion[] | null {
  const bounds = studyPracticeCountBounds(source);
  if (!Number.isInteger(count) || count < bounds.min || count > bounds.max) return null;
  const pool = shuffle(studyPracticePool(source, random), random);
  const used = new Set<string>();
  const picked: StudyPracticeQuestion[] = [];
  let kindIndex = 0;
  while (picked.length < count) {
    const kind = STUDY_PRACTICE_KINDS[kindIndex % STUDY_PRACTICE_KINDS.length] ?? "quiz";
    kindIndex += 1;
    const question = takeKind(pool, kind, used) ?? pool.find((item) => !used.has(item.id)) ?? null;
    if (!question) return null;
    used.add(question.id);
    picked.push(question);
  }
  return shuffle(picked, random);
}

export function publicStudyPracticeQuestion(
  question: StudyPracticeQuestion,
): StudyPracticePublicQuestion {
  return {
    id: question.id,
    kind: question.kind,
    prompt: question.prompt,
    options: question.options,
  };
}

function answerCorrect(question: StudyPracticeQuestion, given: string): boolean {
  if (question.kind === "written") return writtenAnswerMatches(given, question.answer);
  return given === question.answer;
}

/** Score answers in the same order as the issued questions. */
export function scoreStudyPractice(
  questions: readonly StudyPracticeQuestion[],
  answers: readonly string[],
): { correct: boolean[]; score: number; review: StudyPracticeReview[] } | null {
  if (questions.length === 0 || answers.length !== questions.length) return null;
  if (answers.some((answer) => answer.trim().length === 0)) return null;
  const review = questions.map((question, index) => {
    const given = answers[index] ?? "";
    const correct = answerCorrect(question, given);
    return {
      id: question.id,
      kind: question.kind,
      prompt: question.prompt,
      given,
      answer: question.answer,
      correct,
      explanationEn: question.explanationEn,
      explanationKo: question.explanationKo,
      term: question.term,
    };
  });
  const correct = review.map((item) => item.correct);
  return { correct, score: correct.filter(Boolean).length, review };
}

/** Rebuild issued questions from ids so the server can score without storing the set. */
export function studyPracticeQuestionsByIds(
  source: StudyPracticeSource,
  ids: readonly string[],
): StudyPracticeQuestion[] | null {
  if (ids.length === 0) return null;
  const pool = studyPracticePool(source, () => 0);
  const byId = new Map(pool.map((question) => [question.id, question]));
  const questions: StudyPracticeQuestion[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) return null;
    const question = byId.get(id);
    if (!question) return null;
    seen.add(id);
    questions.push(question);
  }
  return questions;
}

export function studyPracticeEvaluation(score: number, total: number): { en: string; ko: string } {
  if (total <= 0) return { en: "No questions in this practice.", ko: "이번 연습에 문제가 없어요." };
  const ratio = score / total;
  if (ratio >= 0.9) {
    return {
      en: "Great work. You know this meetup well.",
      ko: "잘했어요. 이번 모임 내용을 잘 알고 있어요.",
    };
  }
  if (ratio >= 0.7) {
    return { en: "Good work. Review the missed items.", ko: "좋아요. 틀린 항목을 다시 보세요." };
  }
  return {
    en: "Keep practicing. The missed words went to your notebook.",
    ko: "계속 연습해 보세요. 틀린 단어는 노트에 들어갔어요.",
  };
}
