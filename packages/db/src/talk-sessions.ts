import { and, eq } from "drizzle-orm";

import type { Database } from "./client";
import { eventTalkSessions } from "./schema";

export async function findTalkSession(db: Database, eventId: string, userId: string) {
  const rows = await db
    .select()
    .from(eventTalkSessions)
    .where(and(eq(eventTalkSessions.eventId, eventId), eq(eventTalkSessions.userId, userId)))
    .limit(1);
  return rows[0] ?? null;
}

/** Save the first feedback for this person. A second paste does not replace it. */
export async function saveTalkSession(
  db: Database,
  input: {
    eventId: string;
    userId: string;
    feedback: string;
    level: string;
    study: unknown;
    promptId: string;
    model: string;
  },
) {
  const rows = await db.insert(eventTalkSessions).values(input).onConflictDoNothing().returning({
    userId: eventTalkSessions.userId,
  });
  return rows.length > 0;
}
