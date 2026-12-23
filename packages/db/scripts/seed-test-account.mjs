import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import postgres from "postgres";

const EMAIL = "hello@speakground.club";
const NICKNAME = "HelloTest";
const USER_ID = "test-hello-speakground";

function databaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
  const text = readFileSync(join(root, ".env"), "utf8");
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    if (trimmed.slice(0, eq).trim() !== "DATABASE_URL") continue;
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    return value;
  }
  throw new Error("DATABASE_URL is missing.");
}

const sql = postgres(databaseUrl(), { max: 1 });
try {
  const groups = await sql`select id from groups order by created_at asc limit 1`;
  const groupId = groups[0]?.id;
  if (!groupId) throw new Error("No group exists yet.");

  const existing = await sql`select id from "user" where email = ${EMAIL} limit 1`;
  const userId = existing[0]?.id ?? USER_ID;
  if (existing[0]) {
    await sql`
      update "user"
      set name = ${NICKNAME},
          display_name = ${NICKNAME},
          email_verified = true,
          consented_at = coalesce(consented_at, now()),
          profile_fruit = coalesce(profile_fruit, 'peach'),
          updated_at = now()
      where id = ${userId}
    `;
  } else {
    await sql`
      insert into "user" (
        id, name, email, email_verified, display_name, consented_at, profile_fruit
      ) values (
        ${userId}, ${NICKNAME}, ${EMAIL}, true, ${NICKNAME}, now(), 'peach'
      )
    `;
  }

  await sql`
    insert into member_invites (id, group_id, email, nickname)
    values (${`invite-${userId}`}, ${groupId}, ${EMAIL}, ${NICKNAME})
    on conflict (group_id, email) do update set nickname = excluded.nickname
  `;
  await sql`
    insert into group_members (group_id, user_id, role, status)
    values (${groupId}, ${userId}, 'member', 'active')
    on conflict (group_id, user_id) do update set status = 'active'
  `;
  console.info("Test account is ready.");
} finally {
  await sql.end();
}
