import { describe, expect, it } from "vitest";

import {
  findAgentTokenByHash,
  finishAgentAction,
  insertAgentToken,
  listAgentActions,
  recordAgentUse,
  revokeAgentToken,
  startAgentAction,
} from "./agent";
import { findDailySet, importDailySet, listDailySetsForDate } from "./practice";
import { groupMembers, groups } from "./schema";
import { addUser, createTestDb } from "./test-db";

async function setup() {
  const db = await createTestDb();
  await db.insert(groups).values({ id: "other", name: "Other" });
  await addUser(db, "host");
  await db
    .insert(groupMembers)
    .values({ groupId: "main", userId: "host", role: "host", status: "active" });
  await insertAgentToken(db, {
    id: "t1",
    groupId: "main",
    userId: "host",
    name: "OpenClaw",
    scope: "host",
    tokenHash: "hash",
    tokenPrefix: "sg_mcp_abc",
    expiresAt: new Date("2030-01-01T00:00:00Z"),
  });
  return db;
}

describe("agent access", () => {
  it("finds a token with its owner's membership and revokes within the group", async () => {
    const db = await setup();
    expect((await findAgentTokenByHash(db, "hash"))?.membership?.role).toBe("host");
    expect(await findAgentTokenByHash(db, "nope")).toBeNull();
    const now = new Date();
    expect(await revokeAgentToken(db, "other", "t1", now)).toBe(false);
    expect(await revokeAgentToken(db, "main", "t1", now)).toBe(true);
    expect((await findAgentTokenByHash(db, "hash"))?.token.revokedAt).toEqual(now);
  });

  it("records use until the limit refuses", async () => {
    const db = await setup();
    const now = new Date();
    const next = (usage: { minuteCount: number }) =>
      usage.minuteCount >= 1
        ? null
        : { minuteStart: now, minuteCount: usage.minuteCount + 1, dayStart: now, dayCount: 1 };
    expect(await recordAgentUse(db, "t1", now, next)).toBe(true);
    expect(await recordAgentUse(db, "t1", now, next)).toBe(false);
    expect((await findAgentTokenByHash(db, "hash"))?.token.lastUsedAt).toEqual(now);
  });

  it("keeps one action per request id and frees it after a failure", async () => {
    const db = await setup();
    const base = { tokenId: "t1", groupId: "main", tool: "create_post", requestId: "r1" };
    expect(await startAgentAction(db, { ...base, id: "a1" })).toEqual({ started: true });
    await finishAgentAction(db, "a1", { status: "error" });
    expect(await startAgentAction(db, { ...base, id: "a2" })).toEqual({ started: true });
    await finishAgentAction(db, "a2", { status: "ok", targetId: "p1", result: { id: "p1" } });
    const again = await startAgentAction(db, { ...base, id: "a3" });
    expect(again.started ? null : again.existing?.result).toEqual({ id: "p1" });
    expect(await startAgentAction(db, { ...base, id: "a4", requestId: null })).toEqual({
      started: true,
    });
    expect(await startAgentAction(db, { ...base, id: "a5", requestId: null })).toEqual({
      started: true,
    });
    expect(await listAgentActions(db, "main")).toHaveLength(4);
    expect(await listAgentActions(db, "other")).toHaveLength(0);
  });

  it("replaces an imported daily set only when allowed", async () => {
    const db = await createTestDb();
    const set = {
      id: "s1",
      level: "B1",
      topic: "travel",
      practiceDate: "2027-01-01",
      items: [],
      writing: {},
      promptId: "mcp-import@1",
      model: "one",
    };
    expect(await importDailySet(db, set, false)).toBe("s1");
    expect(await importDailySet(db, { ...set, id: "s2", model: "two" }, false)).toBeNull();
    expect((await findDailySet(db, "B1", "2027-01-01"))?.model).toBe("one");
    expect(await importDailySet(db, { ...set, id: "s3", model: "three" }, true)).toBe("s1");
    expect((await listDailySetsForDate(db, "2027-01-01"))[0]?.model).toBe("three");
  });
});
