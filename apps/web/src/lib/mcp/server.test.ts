import { readFileSync } from "node:fs";

import { studyPackSchema } from "@fluentloop/ai";
import {
  addPracticeDays,
  AGENT_HOST_TOOLS,
  AGENT_PRACTICE_TOOLS,
  type AgentScope,
  practiceDate,
} from "@fluentloop/core";
import {
  type Database,
  findDailySet,
  findStudyPack,
  groupMembers,
  insertDailySet,
  listAgentActions,
  saveQuizResponse,
  updateMember,
} from "@fluentloop/db";
import { addUser, createTestDb } from "@fluentloop/db/test-db";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/mcp/route";

import { requireAgent } from "../agent-auth";
import { createAgentToken, removeAgentToken } from "../agent-tokens";
import type { Member } from "../member";
import { importStudyPack } from "../study";

const state = vi.hoisted(() => ({ db: null as unknown }));

vi.mock("../db", () => ({ getDb: () => state.db }));
vi.mock("../env", () => ({
  loadWebEnv: () => ({ BETTER_AUTH_URL: "https://speakground.test" }),
  isGroqConfigured: () => false,
}));

const host: Member = {
  userId: "host",
  displayName: "Host",
  showKorean: true,
  groupId: "main",
  groupName: "Main",
  role: "host",
};

const goldPack = studyPackSchema.parse(
  JSON.parse(
    readFileSync(
      new URL("../../../../../packages/evals/gold/study-pack-travel.json", import.meta.url),
      "utf8",
    ),
  ),
);

function practiceSet(level: string) {
  return {
    items: Array.from({ length: 8 }, (_, index) => ({
      type: "mcq",
      level,
      skill: index % 2 === 0 ? "grammar" : "vocabulary",
      tags: ["present-simple"],
      question: `Question ${index} __`,
      options: ["a", "b", "c", "d"],
      answerIndex: 0,
      explanation: { en: "Use the present simple.", ko: "현재 시제를 씁니다." },
    })),
    writing: {
      prompt: "Write three sentences about a trip you want to take.",
      promptKo: "가고 싶은 여행에 대해 세 문장을 쓰세요.",
    },
  };
}

let db: Database;

beforeEach(async () => {
  db = await createTestDb();
  state.db = db;
  await addUser(db, "host", "Host");
  await db
    .insert(groupMembers)
    .values({ groupId: "main", userId: "host", role: "host", status: "active" });
});

async function token(scope: AgentScope) {
  const created = await createAgentToken(host, { name: scope, scope, expiresInDays: 30 });
  if (!created.ok) throw new Error(created.error);
  return created;
}

function request(secret: string, method: string, params: unknown = {}) {
  return new Request("https://speakground.test/api/mcp", {
    method: "POST",
    headers: {
      authorization: `Bearer ${secret}`,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2025-06-18",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
}

type RpcResult = {
  tools?: { name: string }[];
  isError?: boolean;
  content?: { text: string }[];
  structuredContent?: Record<string, unknown>;
};

async function rpc(secret: string, method: string, params?: unknown): Promise<RpcResult> {
  const response = await POST(request(secret, method, params));
  const text = await response.text();
  expect(response.status, text).toBe(200);
  const json = text.startsWith("{")
    ? text
    : (text
        .split("\n")
        .find((line) => line.startsWith("data:"))
        ?.slice(5) ?? "");
  const body = JSON.parse(json) as { result?: RpcResult; error?: unknown };
  if (!body.result) throw new Error(JSON.stringify(body.error));
  return body.result;
}

function call(secret: string, name: string, args: Record<string, unknown> = {}) {
  return rpc(secret, "tools/call", { name, arguments: args });
}

describe("requireAgent", () => {
  it("acts as the host who created the token", async () => {
    const { token: secret } = await token("host");
    const gate = await requireAgent(request(secret, "tools/list"));
    expect(gate.ok && gate.agent.member).toMatchObject({
      userId: "host",
      groupId: "main",
      role: "host",
    });
  });

  it("refuses unknown, revoked, and expired tokens", async () => {
    const created = await token("host");
    expect((await POST(request("sg_mcp_unknown", "tools/list"))).status).toBe(401);
    const later = new Date(Date.now() + 31 * 24 * 60 * 60_000);
    expect((await requireAgent(request(created.token, "tools/list"), later)).ok).toBe(false);
    await removeAgentToken(host, created.id);
    expect((await POST(request(created.token, "tools/list"))).status).toBe(401);
  });

  it("refuses a token whose owner is no longer host", async () => {
    const { token: secret } = await token("host");
    await updateMember(db, { groupId: "main", userId: "host", role: "member" });
    expect((await POST(request(secret, "tools/list"))).status).toBe(403);
  });
});

describe("MCP endpoint", () => {
  it("lists only the tools for the token's scope", async () => {
    const hostToken = await token("host");
    const practiceToken = await token("practice");
    const hostTools = await rpc(hostToken.token, "tools/list");
    const practiceTools = await rpc(practiceToken.token, "tools/list");
    expect(hostTools.tools?.map((tool) => tool.name)).toEqual([...AGENT_HOST_TOOLS]);
    expect(practiceTools.tools?.map((tool) => tool.name)).toEqual([...AGENT_PRACTICE_TOOLS]);
  });

  it("creates an event once per requestId and logs the write", async () => {
    const { token: secret } = await token("host");
    const args = {
      title: "Travel night",
      topic: "Travel",
      startsAt: "2099-01-10T19:00",
      requestId: "e-1",
    };
    const first = await call(secret, "create_event", args);
    expect(first.isError, first.content?.[0]?.text).toBeFalsy();
    const id = String(first.structuredContent?.id);
    expect(first.structuredContent?.url).toBe(`https://speakground.test/events/${id}`);
    const again = await call(secret, "create_event", args);
    expect(again.structuredContent).toEqual(first.structuredContent);

    const list = await call(secret, "list_events");
    expect(list.structuredContent?.events).toHaveLength(1);
    const actions = await listAgentActions(db, "main");
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ tool: "create_event", status: "ok", targetId: id });
  });

  it("runs the other host tools", async () => {
    const { token: secret } = await token("host");
    const created = await call(secret, "create_event", {
      title: "Travel night",
      topic: "Travel",
      startsAt: "2099-01-10T19:00",
    });
    const eventId = String(created.structuredContent?.id);

    const updated = await call(secret, "update_event", { eventId, location: "Seoul" });
    expect(updated.isError, updated.content?.[0]?.text).toBeFalsy();
    const handout = await call(secret, "save_handout", { eventId, handoutMd: "# Travel" });
    expect(handout.isError, handout.content?.[0]?.text).toBeFalsy();
    const event = await call(secret, "get_event", { eventId });
    expect(event.structuredContent).toMatchObject({
      title: "Travel night",
      location: "Seoul",
      handoutMd: "# Travel",
      durationMinutes: 120,
      going: 1,
    });
    expect(JSON.stringify(event.structuredContent)).not.toContain("Host");

    const post = await call(secret, "create_post", { title: "Hello", body: "See you soon." });
    expect(post.isError, post.content?.[0]?.text).toBeFalsy();
    const group = await call(secret, "send_message", { text: "Hi everyone" });
    expect(group.structuredContent?.room).toBe("group");
    const room = await call(secret, "send_message", { eventId, text: "Welcome" });
    expect(room.structuredContent?.room).toBe("event");

    const spec = await call(secret, "get_study_pack_spec", { eventId });
    expect(spec.structuredContent).toMatchObject({
      promptId: "study-pack@4",
      handoutMd: "# Travel",
    });
    const pack = await call(secret, "publish_study_pack", { eventId, pack: goldPack });
    expect(pack.isError, pack.content?.[0]?.text).toBeFalsy();
    expect(await findStudyPack(db, "main", eventId)).toMatchObject({
      status: "published",
      promptId: "mcp-import@1",
    });
  });

  it("returns validation problems as tool errors", async () => {
    const { token: secret } = await token("host");
    const bad = await call(secret, "create_event", { title: "Travel", startsAt: "tomorrow" });
    expect(bad.isError).toBe(true);
    expect(bad.content?.[0]?.text).toContain("startsAt");
    const online = await call(secret, "create_event", {
      title: "Travel",
      startsAt: "2099-01-10T19:00",
      format: "online",
      requestId: "retry",
    });
    expect(online.content?.[0]?.text).toContain("meetingUrl");
    const fixed = await call(secret, "create_event", {
      title: "Travel",
      startsAt: "2099-01-10T19:00",
      requestId: "retry",
    });
    expect(fixed.isError, fixed.content?.[0]?.text).toBeFalsy();
  });

  it("publishes daily practice without replacing today's set", async () => {
    const { token: secret } = await token("practice");
    const today = practiceDate(new Date());
    const tomorrow = addPracticeDays(today, 1);

    const spec = await call(secret, "get_daily_practice_spec", { level: "B1" });
    expect(spec.structuredContent).toMatchObject({ date: tomorrow, promptId: "practice-set@2" });

    const wrong = await call(secret, "publish_daily_practice", {
      level: "B2",
      set: practiceSet("B1"),
    });
    expect(wrong.isError).toBe(true);

    const first = await call(secret, "publish_daily_practice", {
      level: "B1",
      set: practiceSet("B1"),
    });
    expect(first.structuredContent).toMatchObject({ date: tomorrow, replaced: false });
    const second = await call(secret, "publish_daily_practice", {
      level: "B1",
      set: practiceSet("B1"),
    });
    expect(second.structuredContent).toMatchObject({ replaced: true });
    expect((await findDailySet(db, "B1", tomorrow))?.promptId).toBe("mcp-import@1");

    const status = await call(secret, "get_daily_practice_status");
    expect(status.structuredContent?.missing).toEqual(["A2", "B1+", "B2", "C1"]);

    await insertDailySet(db, {
      id: "own",
      level: "B1",
      topic: "travel",
      practiceDate: today,
      ...practiceSet("B1"),
      promptId: "practice-set@2",
      model: "groq",
    });
    const refused = await call(secret, "publish_daily_practice", {
      date: today,
      level: "B1",
      set: practiceSet("B1"),
    });
    expect(refused.isError).toBe(true);
    expect((await findDailySet(db, "B1", today))?.promptId).toBe("practice-set@2");
  });
});

describe("importStudyPack", () => {
  it("checks the pack and protects member scores", async () => {
    const { token: secret } = await token("host");
    const created = await call(secret, "create_event", {
      title: "Travel night",
      topic: "Travel",
      startsAt: "2099-01-10T19:00",
    });
    const eventId = String(created.structuredContent?.id);
    expect((await importStudyPack(host, eventId, {})).ok).toBe(false);
    const broken = structuredClone(goldPack);
    if (broken.quiz[0]) broken.quiz[0].term = "made up";
    expect((await importStudyPack(host, eventId, broken)).ok).toBe(false);
    expect((await importStudyPack(host, eventId, goldPack)).ok).toBe(true);
    expect((await findStudyPack(db, "main", eventId))?.voicePrompt).toContain("Travel");
    await saveQuizResponse(db, { eventId, userId: "host", answers: [0], score: 1 });
    expect(await importStudyPack(host, eventId, goldPack)).toMatchObject({
      ok: false,
      status: 409,
    });
  });
});
