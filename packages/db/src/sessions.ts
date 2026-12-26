import { count, desc, eq, max } from "drizzle-orm";

import type { Database } from "./client";
import { session } from "./schema";

/** How many times this person signed in, and the latest session times. */
export async function loadUserLoginStats(db: Database, userId: string) {
  const [totals, latest, recent] = await Promise.all([
    db.select({ n: count() }).from(session).where(eq(session.userId, userId)),
    db
      .select({ lastLogin: max(session.updatedAt), lastSignIn: max(session.createdAt) })
      .from(session)
      .where(eq(session.userId, userId)),
    db
      .select({ createdAt: session.createdAt })
      .from(session)
      .where(eq(session.userId, userId))
      .orderBy(desc(session.createdAt))
      .limit(20),
  ]);
  return {
    loginCount: totals[0]?.n ?? 0,
    lastLogin: latest[0]?.lastLogin ?? latest[0]?.lastSignIn ?? null,
    signIns: recent.map((row) => row.createdAt),
  };
}
