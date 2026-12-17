import type { ChatMessage, ChatNotice } from "@fluentloop/db";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  subscriber: null as ((notice: ChatNotice) => void) | null,
  backlog: [] as unknown[],
  onBacklogRead: () => {},
}));

vi.mock("@/lib/member", () => ({
  requireMember: vi.fn(async () => ({ userId: "ann", groupId: "main", role: "member" })),
}));
vi.mock("@/lib/chat", () => ({
  roomAccess: vi.fn(async (_member: unknown, roomId: string) =>
    roomId === "group-main" ? { id: roomId } : null,
  ),
  stillInRoom: vi.fn(async () => true),
}));
vi.mock("@/lib/db", () => ({ getDb: () => ({}) }));
vi.mock("@/lib/chat-hub", () => ({
  getChatHub: () => ({
    subscribe: async (_roomId: string, subscriber: (notice: ChatNotice) => void) => {
      state.subscriber = subscriber;
      return () => {
        state.subscriber = null;
      };
    },
  }),
}));
vi.mock("@fluentloop/db", () => ({
  listMessagesAfter: vi.fn(async () => {
    state.onBacklogRead();
    return state.backlog;
  }),
}));

const { GET } = await import("./route");

function message(id: number): ChatMessage {
  return {
    id,
    roomId: "group-main",
    userId: "bo",
    author: "Bo",
    body: `m${id}`,
    createdAt: "2026-12-14T00:00:00.000Z",
  };
}

async function open(url: string, headers: Record<string, string> = {}) {
  const controller = new AbortController();
  const response = await GET(new Request(url, { headers, signal: controller.signal }), {
    params: Promise.resolve({ roomId: new URL(url).pathname.split("/")[3] ?? "" }),
  });
  return { response, controller };
}

async function readEvents(response: Response, count: number): Promise<string[]> {
  if (!response.body) throw new Error("no stream");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let text = "";
  while (
    text.split("\n\n").filter((chunk) => chunk.startsWith("id:") || chunk.startsWith("event:"))
      .length < count
  ) {
    const { value, done } = await reader.read();
    if (done) break;
    text += value;
  }
  reader.releaseLock();
  return text
    .split("\n\n")
    .filter((chunk) => chunk.startsWith("id:") || chunk.startsWith("event:"));
}

beforeEach(() => {
  state.subscriber = null;
  state.backlog = [];
  state.onBacklogRead = () => {};
});

describe("chat stream", () => {
  it("rejects rooms the member can't use", async () => {
    const { response } = await open("http://x/api/chat/event-secret/stream");
    expect(response.status).toBe(404);
  });

  it("sends the backlog, then live messages, without duplicates", async () => {
    state.backlog = [message(11), message(12)];
    // A message arrives while the backlog is being read: queued, then sent once.
    state.onBacklogRead = () => {
      state.subscriber?.({ type: "message", roomId: "group-main", message: message(12) });
      state.subscriber?.({ type: "message", roomId: "group-main", message: message(13) });
    };
    const { response, controller } = await open("http://x/api/chat/group-main/stream?after=10", {
      "last-event-id": "9",
    });
    expect(response.headers.get("content-type")).toContain("text/event-stream");

    state.subscriber?.({ type: "delete", roomId: "group-main", id: 11 });
    const events = await readEvents(response, 4);
    expect(events.map((event) => event.split("\n")[0])).toEqual([
      "id: 11",
      "id: 12",
      "id: 13",
      "event: delete",
    ]);
    controller.abort();
    expect(state.subscriber).toBeNull();
  });
});
