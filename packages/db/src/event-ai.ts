import { and, count, desc, eq, gte } from "drizzle-orm";

import type { Database } from "./client";
import { eventAiMessages, eventRsvps, events, eventStudyPacks } from "./schema";

export type AiMessageRow = typeof eventAiMessages.$inferSelect;

export type AiTalkEvent = {
  eventId: string;
  title: string;
  topic: string;
  startsAt: Date;
};

export async function listAiMessages(db: Database, eventId: string, userId: string, limit = 40) {
  const rows = await db
    .select()
    .from(eventAiMessages)
    .where(and(eq(eventAiMessages.eventId, eventId), eq(eventAiMessages.userId, userId)))
    .orderBy(desc(eventAiMessages.createdAt))
    .limit(limit);
  return rows.reverse();
}

export async function insertAiMessages(
  db: Database,
  rows: (typeof eventAiMessages.$inferInsert)[],
) {
  if (rows.length === 0) return;
  await db.insert(eventAiMessages).values(rows);
}

export async function countAiUserMessagesSince(
  db: Database,
  eventId: string,
  userId: string,
  since: Date,
) {
  const rows = await db
    .select({ n: count() })
    .from(eventAiMessages)
    .where(
      and(
        eq(eventAiMessages.eventId, eventId),
        eq(eventAiMessages.userId, userId),
        eq(eventAiMessages.role, "user"),
        gte(eventAiMessages.createdAt, since),
      ),
    );
  return Number(rows[0]?.n ?? 0);
}

/** User turns in AI topic chats, newest first. */
export async function listUserAiTalkProgress(db: Database, groupId: string, userId: string) {
  return db
    .select({
      eventId: eventAiMessages.eventId,
      title: events.title,
      topic: events.topic,
      createdAt: eventAiMessages.createdAt,
    })
    .from(eventAiMessages)
    .innerJoin(events, eq(eventAiMessages.eventId, events.id))
    .where(
      and(
        eq(eventAiMessages.groupId, groupId),
        eq(eventAiMessages.userId, userId),
        eq(eventAiMessages.role, "user"),
        eq(events.groupId, groupId),
      ),
    )
    .orderBy(desc(eventAiMessages.createdAt));
}

/** Meetups this person is going to, once a study pack has been created. */
export async function listAiTalkEvents(
  db: Database,
  groupId: string,
  userId: string,
): Promise<AiTalkEvent[]> {
  return db
    .select({
      eventId: events.id,
      title: events.title,
      topic: events.topic,
      startsAt: events.startsAt,
    })
    .from(eventRsvps)
    .innerJoin(events, eq(eventRsvps.eventId, events.id))
    .innerJoin(eventStudyPacks, eq(eventStudyPacks.eventId, events.id))
    .where(
      and(
        eq(events.groupId, groupId),
        eq(eventRsvps.userId, userId),
        eq(eventRsvps.status, "going"),
        eq(eventStudyPacks.groupId, groupId),
      ),
    )
    .orderBy(desc(events.startsAt))
    .limit(20);
}
