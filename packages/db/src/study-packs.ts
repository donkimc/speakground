import { and, desc, eq } from "drizzle-orm";

import type { Database } from "./client";
import { events, eventStudyPacks, studyQuizResponses } from "./schema";

export type StudyPackRow = typeof eventStudyPacks.$inferSelect;

export async function findStudyPack(db: Database, groupId: string, eventId: string) {
  const rows = await db
    .select()
    .from(eventStudyPacks)
    .where(and(eq(eventStudyPacks.groupId, groupId), eq(eventStudyPacks.eventId, eventId)))
    .limit(1);
  return rows[0] ?? null;
}

/** Published packs for these events, so lists can show "Study" links. */
export async function listPublishedPackEventIds(
  db: Database,
  groupId: string,
): Promise<Set<string>> {
  const rows = await db
    .select({ eventId: eventStudyPacks.eventId })
    .from(eventStudyPacks)
    .where(and(eq(eventStudyPacks.groupId, groupId), eq(eventStudyPacks.status, "published")));
  return new Set(rows.map((row) => row.eventId));
}

/**
 * Save a newly generated pack as a draft. Replacing a pack also clears quiz
 * answers, because they were scored against the old answer key.
 */
export async function saveDraftPack(
  db: Database,
  input: {
    eventId: string;
    groupId: string;
    topic: string;
    content: unknown;
    promptId: string;
    model: string;
    voicePrompt?: string;
  },
) {
  const voicePrompt = input.voicePrompt ?? "";
  await db.transaction(async (tx) => {
    await tx.delete(studyQuizResponses).where(eq(studyQuizResponses.eventId, input.eventId));
    await tx
      .insert(eventStudyPacks)
      .values({ ...input, voicePrompt, status: "draft" })
      .onConflictDoUpdate({
        target: eventStudyPacks.eventId,
        set: {
          topic: input.topic,
          content: input.content,
          promptId: input.promptId,
          model: input.model,
          voicePrompt,
          status: "draft",
          createdAt: new Date(),
          publishedAt: null,
        },
      });
  });
}

/**
 * Save a finished pack as published. Refuses when members already have scores,
 * because replacing the pack would leave those scores against the wrong answers.
 */
export async function savePublishedPack(
  db: Database,
  input: {
    eventId: string;
    groupId: string;
    topic: string;
    content: unknown;
    promptId: string;
    model: string;
    voicePrompt: string;
  },
): Promise<"saved" | "missing" | "scored"> {
  return db.transaction(async (tx) => {
    const event = await tx
      .select({ id: events.id })
      .from(events)
      .where(and(eq(events.groupId, input.groupId), eq(events.id, input.eventId)))
      .for("update");
    if (event.length === 0) return "missing";
    await tx
      .select({ eventId: eventStudyPacks.eventId })
      .from(eventStudyPacks)
      .where(eq(eventStudyPacks.eventId, input.eventId))
      .for("update");
    const scores = await tx
      .select({ userId: studyQuizResponses.userId })
      .from(studyQuizResponses)
      .where(eq(studyQuizResponses.eventId, input.eventId))
      .limit(1);
    if (scores.length > 0) return "scored";
    const now = new Date();
    const values = {
      topic: input.topic,
      content: input.content,
      promptId: input.promptId,
      model: input.model,
      voicePrompt: input.voicePrompt,
      status: "published",
      createdAt: now,
      publishedAt: now,
    };
    await tx
      .insert(eventStudyPacks)
      .values({ eventId: input.eventId, groupId: input.groupId, ...values })
      .onConflictDoUpdate({ target: eventStudyPacks.eventId, set: values });
    return "saved";
  });
}

export async function setPackPublished(
  db: Database,
  groupId: string,
  eventId: string,
  published: boolean,
): Promise<boolean> {
  const rows = await db
    .update(eventStudyPacks)
    .set({ status: published ? "published" : "draft", publishedAt: published ? new Date() : null })
    .where(and(eq(eventStudyPacks.groupId, groupId), eq(eventStudyPacks.eventId, eventId)))
    .returning({ eventId: eventStudyPacks.eventId });
  return rows.length > 0;
}

/** Meetup quizzes this person has finished, newest first. */
export async function listUserQuizProgress(db: Database, groupId: string, userId: string) {
  return db
    .select({
      eventId: studyQuizResponses.eventId,
      title: events.title,
      topic: events.topic,
      score: studyQuizResponses.score,
      answers: studyQuizResponses.answers,
      completedAt: studyQuizResponses.completedAt,
    })
    .from(studyQuizResponses)
    .innerJoin(events, eq(studyQuizResponses.eventId, events.id))
    .where(and(eq(studyQuizResponses.userId, userId), eq(events.groupId, groupId)))
    .orderBy(desc(studyQuizResponses.completedAt));
}

export async function listCompletedQuizEventIds(
  db: Database,
  userId: string,
): Promise<Set<string>> {
  const rows = await db
    .select({ eventId: studyQuizResponses.eventId })
    .from(studyQuizResponses)
    .where(eq(studyQuizResponses.userId, userId));
  return new Set(rows.map((row) => row.eventId));
}

export async function findQuizResponse(db: Database, eventId: string, userId: string) {
  const rows = await db
    .select()
    .from(studyQuizResponses)
    .where(and(eq(studyQuizResponses.eventId, eventId), eq(studyQuizResponses.userId, userId)))
    .limit(1);
  return rows[0] ?? null;
}

/** Save the latest practice result. A later session replaces the earlier score. */
export async function saveQuizResponse(
  db: Database,
  input: { eventId: string; userId: string; answers: unknown; score: number },
): Promise<boolean> {
  const rows = await db
    .insert(studyQuizResponses)
    .values({ ...input, completedAt: new Date() })
    .onConflictDoUpdate({
      target: [studyQuizResponses.eventId, studyQuizResponses.userId],
      set: { answers: input.answers, score: input.score, completedAt: new Date() },
    })
    .returning({ userId: studyQuizResponses.userId });
  return rows.length > 0;
}
