import { describe, expect, it } from "vitest";

import { readFlags } from "./cli-flags";

describe("readFlags", () => {
  it("reads values and bare flags", () => {
    expect(readFlags(["--email", "a@b.c", "--force", "--role", "host"])).toEqual({
      email: "a@b.c",
      force: "true",
      role: "host",
    });
  });

  it("ignores stray arguments", () => {
    expect(readFlags(["extra", "--code", "X"])).toEqual({ code: "X" });
  });
});
