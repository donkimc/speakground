import { describe, expect, it } from "vitest";

import { isStorageConfigured, loadWebEnv } from "./env";

const base = {
  DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:5432/fluentloop",
  BETTER_AUTH_SECRET: "test-secret-at-least-32-characters-long",
  BETTER_AUTH_URL: "http://localhost:3000",
};

describe("loadWebEnv", () => {
  it("accepts minimal auth config", () => {
    const env = loadWebEnv(base);
    expect(env.DATABASE_URL).toContain("postgresql://");
    expect(env.RESEND_API_KEY).toBeUndefined();
  });

  it("treats blank optional settings as unset", () => {
    const env = loadWebEnv({
      ...base,
      BUCKET: "",
      ENDPOINT: "",
      RESEND_API_KEY: "re_test",
    });
    expect(env.BUCKET).toBeUndefined();
    expect(env.ENDPOINT).toBeUndefined();
    expect(env.RESEND_API_KEY).toBe("re_test");
    expect(isStorageConfigured(env)).toBe(false);
  });

  it("rejects a short auth secret", () => {
    expect(() =>
      loadWebEnv({
        ...base,
        BETTER_AUTH_SECRET: "too-short",
      }),
    ).toThrow();
  });

  it("turns the photo album on only with full bucket credentials", () => {
    expect(isStorageConfigured(loadWebEnv(base))).toBe(false);
    expect(isStorageConfigured(loadWebEnv({ ...base, BUCKET: "photos" }))).toBe(false);
    const env = loadWebEnv({
      ...base,
      BUCKET: "photos",
      ACCESS_KEY_ID: "id",
      SECRET_ACCESS_KEY: "secret",
      ENDPOINT: "https://storage.example.com",
    });
    expect(isStorageConfigured(env)).toBe(true);
    expect(env.BUCKET_URL_STYLE).toBe("path");
  });
});
