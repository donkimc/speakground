import { CHAT_CHANNEL, type ChatNotice, listenTo } from "@fluentloop/db";
import { z } from "zod";

import { loadWebEnv } from "./env";

type Subscriber = (notice: ChatNotice) => void;
type Listen = (channel: string, onNotify: (payload: string) => void) => Promise<void>;

const messageSchema = z.object({
  id: z.number().int(),
  roomId: z.string(),
  userId: z.string().nullable(),
  author: z.string().nullable(),
  body: z.string().nullable(),
  createdAt: z.string(),
});

const noticeSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("message"), roomId: z.string(), message: messageSchema }),
  z.object({ type: z.literal("delete"), roomId: z.string(), id: z.number().int() }),
]);

/**
 * Fans chat notifications from one Postgres LISTEN connection out to the SSE
 * streams open in this process. Every web replica runs its own hub.
 */
export function createChatHub(listen: Listen) {
  const rooms = new Map<string, Set<Subscriber>>();
  let listening: Promise<void> | null = null;

  function dispatch(payload: string) {
    let parsed: ChatNotice;
    try {
      parsed = noticeSchema.parse(JSON.parse(payload));
    } catch {
      console.error("[chat] ignored a malformed notification");
      return;
    }
    for (const subscriber of rooms.get(parsed.roomId) ?? []) subscriber(parsed);
  }

  return {
    /** Resolves once the hub is listening. Call the returned function to stop. */
    async subscribe(roomId: string, subscriber: Subscriber): Promise<() => void> {
      listening ??= listen(CHAT_CHANNEL, dispatch).catch((error: unknown) => {
        listening = null;
        throw error;
      });
      await listening;
      const set = rooms.get(roomId) ?? new Set<Subscriber>();
      set.add(subscriber);
      rooms.set(roomId, set);
      return () => {
        set.delete(subscriber);
        if (set.size === 0) rooms.delete(roomId);
      };
    },
    subscriberCount(roomId: string): number {
      return rooms.get(roomId)?.size ?? 0;
    },
  };
}

export type ChatHub = ReturnType<typeof createChatHub>;

const globalForHub = globalThis as typeof globalThis & { __fluentloopChatHub?: ChatHub };

export function getChatHub(): ChatHub {
  globalForHub.__fluentloopChatHub ??= createChatHub((channel, onNotify) =>
    listenTo(loadWebEnv().DATABASE_URL, channel, onNotify),
  );
  return globalForHub.__fluentloopChatHub;
}
