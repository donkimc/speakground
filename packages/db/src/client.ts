import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { schema } from "./schema";

export type Database = ReturnType<typeof createDb>;

/** Create a Drizzle client. Callers own the lifecycle (one per process is fine). */
export function createDb(connectionString: string) {
  const client = postgres(connectionString, { max: 20 });
  return drizzle(client, { schema });
}

/**
 * LISTEN on a channel over its own connection (LISTEN needs a dedicated one).
 * postgres.js re-listens after a reconnect. Resolves once listening.
 */
export async function listenTo(
  connectionString: string,
  channel: string,
  onNotify: (payload: string) => void,
): Promise<void> {
  const client = postgres(connectionString, { max: 1 });
  await client.listen(channel, onNotify);
}
