import { type NotebookDraft, notebookDraft, notebookKey } from "./notebook";

/** Sizes of a meetup study pack. One shared pack per event, with items from A2 through C1. */
export const STUDY_VOCABULARY_COUNT = 10;
export const STUDY_IDIOM_COUNT = 5;
export const STUDY_DISCUSSION_COUNT = 6;
export const STUDY_QUIZ_COUNT = 8;

export type StudyCard = {
  term: string;
  meaning: { en: string; ko: string };
  example: string;
};

export type StudyQuizItem = {
  term: string;
  question: string;
  options: readonly string[];
  answerIndex: number;
};

/** Meetup study practice is for people who joined. Hosts can still open a pack to prepare it. */
export function canSeeMeetupStudy(input: { going: boolean; canManage: boolean }): boolean {
  return input.going || input.canManage;
}

/** Notebook entry for one flashcard. Null if the card is too long to save. */
export function entryFromCard(card: StudyCard): NotebookDraft | null {
  return notebookDraft(card.term, card.meaning.ko, card.example);
}

/** The card with this term, matched the same way as notebook entries. */
export function findCard(cards: readonly StudyCard[], term: string): StudyCard | null {
  const key = notebookKey(term);
  return cards.find((card) => notebookKey(card.term) === key) ?? null;
}

/** Cards behind missed quiz questions, one entry per term, ready for the notebook. */
export function entriesFromQuizMisses(
  quiz: readonly StudyQuizItem[],
  correct: readonly boolean[],
  cards: readonly StudyCard[],
): NotebookDraft[] {
  const drafts: NotebookDraft[] = [];
  const seen = new Set<string>();
  quiz.forEach((item, index) => {
    if (correct[index]) return;
    const card = findCard(cards, item.term);
    const draft = card ? entryFromCard(card) : null;
    if (!draft) return;
    const key = notebookKey(draft.term);
    if (seen.has(key)) return;
    seen.add(key);
    drafts.push(draft);
  });
  return drafts;
}
