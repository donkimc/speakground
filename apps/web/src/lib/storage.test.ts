import { afterEach, describe, expect, it, vi } from "vitest";

import { loadWebEnv } from "./env";
import { createStorage } from "./storage";

const env = loadWebEnv({
  DATABASE_URL: "postgresql://localhost/x",
  BETTER_AUTH_SECRET: "test-secret-at-least-32-characters-long",
  BETTER_AUTH_URL: "http://localhost:3000",
  BUCKET: "photos",
  ACCESS_KEY_ID: "id",
  SECRET_ACCESS_KEY: "secret",
  ENDPOINT: "https://storage.example.com",
});

afterEach(() => vi.unstubAllGlobals());

describe("storage", () => {
  it("is off without credentials", () => {
    expect(createStorage({ ...env, BUCKET: undefined })).toBeNull();
  });

  it("signs requests to path-style URLs", async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await createStorage(env)?.put("photos/main/a b.jpg", new Uint8Array([1]), "image/jpeg");
    const [request] = fetchMock.mock.calls[0] as unknown as [Request];
    expect(request.url).toBe("https://storage.example.com/photos/photos/main/a%20b.jpg");
    expect(request.method).toBe("PUT");
    expect(request.headers.get("content-length")).toBe("1");
    expect(request.headers.get("authorization")).toContain("AWS4-HMAC-SHA256");
  });

  it("uses virtual-hosted URLs when asked", async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 404 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await createStorage({ ...env, BUCKET_URL_STYLE: "virtual" })?.get("k.jpg");
    const [request] = fetchMock.mock.calls[0] as unknown as [Request];
    expect(request.url).toBe("https://photos.storage.example.com/k.jpg");
    expect(result).toBeNull();
  });

  it("reports failed uploads", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("denied", { status: 403 })),
    );
    await expect(createStorage(env)?.put("k", new Uint8Array(), "image/jpeg")).rejects.toThrow(
      "Bucket upload failed (403)",
    );
  });
});
