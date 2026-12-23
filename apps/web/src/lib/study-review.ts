import {
  findStudyPack,
  listCompletedQuizEventIds,
  listPublishedPackEventIds,
} from "@fluentloop/db";

import { getDb } from "./db";
import { loadEventLists } from "./events";
import type { Member } from "./member";
import { loadProgress } from "./progress";

export type ReviewItem = { term: string; example: string };

function cardsFrom(content: unknown): ReviewItem[] {
  if (!content || typeof content !== "object") return [];
  const record = content as { vocabulary?: unknown; idioms?: unknown };
  const cards = [
    ...(Array.isArray(record.vocabulary) ? record.vocabulary : []),
    ...(Array.isArray(record.idioms) ? record.idioms : []),
  ];
  const items: ReviewItem[] = [];
  for (const card of cards) {
    if (!card || typeof card !== "object") continue;
    const term = "term" in card && typeof card.term === "string" ? card.term : "";
    const example = "example" in card && typeof card.example === "string" ? card.example : "";
    if (term && example) items.push({ term, example });
  }
  return items;
}

/** Phrases to review: notebook misses, then words from a meetup pack not yet quizzed. */
export async function loadStudyHome(member: Member) {
  const progress = await loadProgress(member);
  const db = getDb();
  const [{ upcoming, past }, published, done] = await Promise.all([
    loadEventLists(member),
    listPublishedPackEventIds(db, member.groupId),
    listCompletedQuizEventIds(db, member.userId),
  ]);
  const events = [...upcoming, ...past].filter((event) => event.myStatus === "going");
  const meetupStudies = events
    .filter((event) => published.has(event.id) && !event.cancelled)
    .map((event) => ({
      id: event.id,
      title: event.title,
      topic: event.topic,
      done: done.has(event.id),
    }));
  const newPacks = events.filter(
    (event) => published.has(event.id) && !done.has(event.id) && !event.cancelled,
  );
  const review = [...progress.mistakes];
  const nextPack = newPacks[0];
  if (nextPack && review.length < 6) {
    const pack = await findStudyPack(db, member.groupId, nextPack.id);
    for (const item of cardsFrom(pack?.content)) {
      if (review.length >= 6) break;
      if (!review.some((row) => row.term === item.term)) review.push(item);
    }
  }
  return {
    streak: progress.streak,
    practicedToday: progress.practicedToday,
    review,
    newPacks,
    meetupStudies,
  };
}
