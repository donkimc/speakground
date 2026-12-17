import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";

import type { Database } from "./client";
import { schema } from "./schema";

const drizzleDir = fileURLToPath(new URL("../drizzle", import.meta.url));

/**
 * In-memory Postgres with every migration applied. Test-only: lets data-access
 * functions run real SQL (locks, constraints) without a database server.
 */
export async function createTestDb(): Promise<Database> {
  return (await createTestDatabase()).db;
}

let template: Promise<File | Blob> | null = null;

/** Migrate once per test worker, then copy the data directory for each test. */
async function migratedTemplate(): Promise<File | Blob> {
  template ??= (async () => {
    const client = new PGlite();
    const journal = JSON.parse(readFileSync(`${drizzleDir}/meta/_journal.json`, "utf8")) as {
      entries: { tag: string }[];
    };
    for (const entry of journal.entries) {
      const sql = readFileSync(`${drizzleDir}/${entry.tag}.sql`, "utf8");
      for (const statement of sql.split("--> statement-breakpoint")) {
        if (statement.trim()) await client.exec(statement);
      }
    }
    const dump = await client.dumpDataDir("none");
    await client.close();
    return dump;
  })();
  return template;
}

/** The database plus its PGlite client, for tests that LISTEN for notifications. */
export async function createTestDatabase(): Promise<{ db: Database; client: PGlite }> {
  const client = new PGlite({ loadDataDir: await migratedTemplate() });
  return { db: drizzle(client, { schema }) as unknown as Database, client };
}

export async function addUser(db: Database, id: string, name = id) {
  const { user } = schema;
  await db.insert(user).values({ id, name, email: `${id}@test.invalid`, consentedAt: new Date() });
}
