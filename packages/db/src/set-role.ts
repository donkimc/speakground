import { eq, sql } from "drizzle-orm";
import { z } from "zod";

import { readFlags } from "./cli-flags";
import { createDb } from "./client";
import { findGroup, findPrimaryGroup } from "./groups";
import { groupMembers, user } from "./schema";

/**
 * Owner CLI: give someone a role in a group, e.g. make the founder the host.
 *   pnpm --filter @fluentloop/db set-role --email you@example.com --role host
 * The person must have signed in once. They become an active member if they were not.
 */
const argsSchema = z.object({
  email: z.string().email(),
  role: z.enum(["host", "cohost", "member"]),
  group: z.string().min(1).max(64).optional(),
});

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }

  const raw = readFlags(process.argv.slice(2));
  const options = argsSchema.parse({ email: raw.email, role: raw.role, group: raw.group });

  const db = createDb(databaseUrl);
  const group = options.group ? await findGroup(db, options.group) : await findPrimaryGroup(db);
  if (!group) throw new Error("No group found. Run the migrations first.");

  const people = await db
    .select({ id: user.id, name: user.name })
    .from(user)
    .where(eq(user.email, options.email.toLowerCase()))
    .limit(1);
  const person = people[0];
  if (!person) throw new Error(`No user with email ${options.email}. Sign in once first.`);

  await db
    .insert(groupMembers)
    .values({ groupId: group.id, userId: person.id, role: options.role, status: "active" })
    .onConflictDoUpdate({
      target: [groupMembers.groupId, groupMembers.userId],
      set: { role: options.role, status: sql`'active'` },
    });

  console.info(
    JSON.stringify({ group: group.name, user: person.name, role: options.role }, null, 2),
  );
  process.exit(0);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
