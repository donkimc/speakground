import { and, eq } from "drizzle-orm";

import type { Database } from "./client";
import { eventConversationReviews, user } from "./schema";

export async function findConversationReview(db: Database, groupId: string, eventId: string) {
  const rows = await db
    .select({
      eventId: eventConversationReviews.eventId,
      groupId: eventConversationReviews.groupId,
      transcript: eventConversationReviews.transcript,
      content: eventConversationReviews.content,
      promptId: eventConversationReviews.promptId,
      model: eventConversationReviews.model,
      createdAt: eventConversationReviews.createdAt,
      uploaderName: user.displayName,
      uploaderFallback: user.name,
    })
    .from(eventConversationReviews)
    .leftJoin(user, eq(eventConversationReviews.uploadedBy, user.id))
    .where(
      and(
        eq(eventConversationReviews.groupId, groupId),
        eq(eventConversationReviews.eventId, eventId),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

/** Save the group's review. A later upload replaces the previous one. */
export async function saveConversationReview(
  db: Database,
  input: {
    eventId: string;
    groupId: string;
    transcript: string;
    content: unknown;
    promptId: string;
    model: string;
    uploadedBy: string;
  },
) {
  await db
    .insert(eventConversationReviews)
    .values(input)
    .onConflictDoUpdate({
      target: eventConversationReviews.eventId,
      set: {
        transcript: input.transcript,
        content: input.content,
        promptId: input.promptId,
        model: input.model,
        uploadedBy: input.uploadedBy,
        createdAt: new Date(),
      },
    });
}
