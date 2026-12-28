import {
  type Database,
  findPhoto,
  groupMembers,
  insertPhotoComment,
  listAgentActions,
  listEventFiles,
  listHomeSlides,
  listPhotoComments,
  listPhotos,
} from "@fluentloop/db";
import { addUser, createTestDb } from "@fluentloop/db/test-db";
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET, PUT } from "@/app/api/mcp/upload/route";

import { requireAgent } from "../agent-auth";
import {
  createAgentToken,
  deleteRevokedToken,
  loadAgentConnections,
  removeAgentToken,
} from "../agent-tokens";
import type { Member } from "../member";
import { MCP_TOOLS } from "./server";
import { callTool } from "./tool";

const state = vi.hoisted(() => ({
  db: null as unknown,
  files: new Map<string, Uint8Array>(),
}));

vi.mock("../db", () => ({ getDb: () => state.db }));
vi.mock("../env", () => ({
  loadWebEnv: () => ({
    BETTER_AUTH_URL: "https://speakground.test",
    BETTER_AUTH_SECRET: "test-secret-that-is-at-least-32-characters",
  }),
  isGroqConfigured: () => false,
}));
vi.mock("../storage", () => ({
  getStorage: () => ({
    put: async (key: string, body: Uint8Array) => {
      state.files.set(key, new Uint8Array(body));
    },
    get: async () => null,
    remove: async (key: string) => {
      state.files.delete(key);
    },
  }),
}));

const host: Member = {
  userId: "host",
  displayName: "Host",
  showKorean: true,
  groupId: "main",
  groupName: "Main",
  role: "host",
};

let db: Database;
let connection: { id: string; token: string };
let eventId: string;

beforeEach(async () => {
  db = await createTestDb();
  state.db = db;
  state.files.clear();
  await addUser(db, "host", "Host");
  await db
    .insert(groupMembers)
    .values({ groupId: "main", userId: "host", role: "host", status: "active" });
  const created = await createAgentToken(host, { name: "Host", scope: "host", expiresInDays: 30 });
  if (!created.ok) throw new Error(created.error);
  connection = created;
  const event = await call("create_event", { title: "Travel night", startsAt: "2099-01-10T19:00" });
  eventId = String(event.id);
});

async function agent(token = connection.token) {
  const gate = await requireAgent(
    new Request("https://speakground.test/api/mcp", {
      headers: { authorization: `Bearer ${token}` },
    }),
  );
  if (!gate.ok) throw new Error("unauthorized");
  return gate.agent;
}

async function run(name: string, args: Record<string, unknown> = {}, token = connection.token) {
  const tool = MCP_TOOLS.find((item) => item.name === name);
  if (!tool) throw new Error(name);
  return callTool(await agent(token), tool, args, { origin: "https://speakground.test" });
}

async function call(name: string, args: Record<string, unknown> = {}) {
  const result = await run(name, args);
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

function authorization(data: Record<string, unknown>): string {
  return (data.headers as { Authorization: string }).Authorization;
}

function send(data: Record<string, unknown>, body: Uint8Array<ArrayBuffer> | Buffer) {
  return PUT(
    new Request("https://speakground.test/api/mcp/upload", {
      method: "PUT",
      headers: { Authorization: authorization(data) },
      body: new Uint8Array(body),
    }),
  );
}

const pdf = (text = "one") => new TextEncoder().encode(`%PDF-1.4\n${text}\n%%EOF`);

async function png() {
  return sharp({
    create: {
      width: 2000,
      height: 1000,
      channels: 4,
      background: { r: 20, g: 80, b: 120, alpha: 1 },
    },
  })
    .png()
    .toBuffer();
}

describe("MCP media uploads", () => {
  it("uploads and replaces a PDF through single-use links", async () => {
    const first = await call("upload_pdf", { eventId, fileName: "handout.pdf" });
    expect(first.status).toBe("waiting_for_upload");
    expect(await listEventFiles(db, "main", eventId)).toHaveLength(0);

    const invalid = await send(first, new TextEncoder().encode("not a pdf"));
    expect(invalid.status).toBe(400);
    expect((await send(first, pdf())).status).toBe(200);
    expect((await send(first, pdf())).status).toBe(409);

    const status = await call("get_upload_status", { uploadId: first.uploadId });
    expect(status).toMatchObject({ status: "published", kind: "pdf", replaced: false });

    const replacement = await call("upload_pdf", { eventId, replaceFileId: status.id });
    expect((await send(replacement, pdf("second version"))).status).toBe(200);
    const files = await listEventFiles(db, "main", eventId);
    expect(files).toHaveLength(1);
    expect(files[0]).toMatchObject({ id: status.id, name: "handout.pdf" });
    expect(state.files.size).toBe(1);
    expect(new TextDecoder().decode(state.files.get(files[0]?.bucketKey ?? ""))).toContain(
      "second version",
    );

    const view = await loadAgentConnections(host);
    expect(view.actions.map((action) => action.tool)).toEqual(
      expect.arrayContaining(["prepare_pdf_upload", "upload_pdf"]),
    );
  });

  it("resizes photos, removes metadata, and replaces a photo while keeping comments", async () => {
    const jpeg = await sharp(await png())
      .withExif({ IFD0: { Copyright: "private location" } })
      .jpeg()
      .toBuffer();
    const ticket = await call("upload_photo", { eventId, caption: "First" });
    const info = await GET(
      new Request("https://speakground.test/api/mcp/upload", {
        headers: { Authorization: authorization(ticket) },
      }),
    );
    expect(await info.json()).toMatchObject({ kind: "photo", eventTitle: "Travel night" });

    const response = await send(ticket, jpeg);
    expect(response.status).toBe(200);
    const saved = (await response.json()) as { id: string };
    const photo = await findPhoto(db, "main", saved.id);
    expect(photo).toMatchObject({ width: 1600, height: 800, caption: "First", eventId });
    const stored = state.files.get(photo?.bucketKey ?? "") ?? new Uint8Array();
    expect((await sharp(stored).metadata()).exif).toBeUndefined();
    expect(state.files.size).toBe(2);

    await insertPhotoComment(db, {
      id: "comment",
      groupId: "main",
      photoId: saved.id,
      authorId: "host",
      body: "Nice",
    });

    await call("update_photo_caption", { photoId: saved.id, caption: "Updated" });
    expect((await findPhoto(db, "main", saved.id))?.caption).toBe("Updated");

    const small = await sharp({
      create: { width: 20, height: 10, channels: 3, background: "#ffffff" },
    })
      .png()
      .toBuffer();
    const replaced = await call("upload_photo", {
      replacePhotoId: saved.id,
      contentBase64: small.toString("base64"),
    });
    expect(replaced).toMatchObject({ status: "published", replaced: true });
    const newId = String(replaced.id);
    expect(newId).not.toBe(saved.id);
    expect(await findPhoto(db, "main", saved.id)).toBeNull();
    expect(await listPhotos(db, "main", eventId)).toMatchObject([
      { id: newId, caption: "Updated", width: 20, height: 10 },
    ]);
    expect(await listPhotoComments(db, "main", newId)).toHaveLength(1);
    const slides = await listHomeSlides(db, "main");
    expect(slides.filter((slide) => slide.kind === "photo").map((slide) => slide.photoId)).toEqual([
      newId,
    ]);
    expect(state.files.size).toBe(2);
  });

  it("refuses tampered, expired, and revoked upload links and practice tokens", async () => {
    const ticket = await call("upload_pdf", { eventId, fileName: "a.pdf" });
    const tampered = {
      headers: { Authorization: `${authorization(ticket).slice(0, -2)}xx` },
    };
    expect((await send(tampered, pdf())).status).toBe(401);

    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date(Date.now() + 16 * 60_000));
      expect((await send(ticket, pdf())).status).toBe(401);
    } finally {
      vi.useRealTimers();
    }

    const practice = await createAgentToken(host, {
      name: "Practice",
      scope: "practice",
      expiresInDays: 30,
    });
    if (!practice.ok) throw new Error(practice.error);
    expect(await run("upload_pdf", { eventId, fileName: "a.pdf" }, practice.token)).toMatchObject({
      ok: false,
    });

    await removeAgentToken(host, connection.id);
    expect((await send(ticket, pdf())).status).toBe(401);
    expect(state.files.size).toBe(0);
  });

  it("refuses missing events and oversized files", async () => {
    expect(await run("upload_pdf", { eventId: "missing", fileName: "a.pdf" })).toMatchObject({
      ok: false,
    });
    expect(await run("upload_pdf", { eventId, fileName: "a.txt" })).toMatchObject({ ok: false });
    const ticket = await call("upload_pdf", { eventId, fileName: "a.pdf" });
    const response = await PUT(
      new Request("https://speakground.test/api/mcp/upload", {
        method: "PUT",
        headers: {
          Authorization: authorization(ticket),
          "Content-Length": String(9 * 1024 * 1024),
        },
        body: pdf(),
      }),
    );
    expect(response.status).toBe(413);
  });

  it("deletes only revoked tokens in the same group", async () => {
    expect(await deleteRevokedToken(host, connection.id)).toBe(false);
    await removeAgentToken(host, connection.id);
    expect(await deleteRevokedToken({ ...host, groupId: "other" }, connection.id)).toBe(false);
    expect(await deleteRevokedToken(host, connection.id)).toBe(true);
    const view = await loadAgentConnections(host);
    expect(view.tokens).toHaveLength(0);
    expect(await listAgentActions(db, "main")).toHaveLength(0);
  });
});
