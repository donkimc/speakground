import { type LevelBand, memberLevel } from "@fluentloop/core";
import { listSkillRatings, user } from "@fluentloop/db";
import { eq } from "drizzle-orm";

import { getDb } from "./db";

/** Stored band if they set one or a quiz saved one; otherwise ratings, or B1. */
export async function readMemberLevel(userId: string): Promise<LevelBand> {
  const db = getDb();
  const [ratings, rows] = await Promise.all([
    listSkillRatings(db, userId),
    db.select({ englishLevel: user.englishLevel }).from(user).where(eq(user.id, userId)).limit(1),
  ]);
  return memberLevel(rows[0]?.englishLevel, ratings);
}

export async function saveMemberLevel(userId: string, level: LevelBand): Promise<void> {
  await getDb()
    .update(user)
    .set({ englishLevel: level, updatedAt: new Date() })
    .where(eq(user.id, userId));
}
