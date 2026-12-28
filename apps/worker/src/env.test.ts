import { describe, expect, it } from "vitest";

import { loadEnv } from "./env";

describe("loadEnv", () => {
  it("defaults to a development dry run", () => {
    expect(loadEnv({})).toMatchObject({ NODE_ENV: "development", DRY_RUN: true });
  });

  it("rejects invalid values", () => {
    expect(() => loadEnv({ DRY_RUN: "yes" })).toThrow();
  });

  it("needs the database and model key for a real run", () => {
    expect(() => loadEnv({ DRY_RUN: "false" })).toThrow();
    expect(
      loadEnv({ DRY_RUN: "false", DATABASE_URL: "postgres://db", GROQ_API_KEY: "key" }).DRY_RUN,
    ).toBe(false);
  });
});
