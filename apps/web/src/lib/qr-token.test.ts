import { describe, expect, it } from "vitest";

import { createQrTokens } from "./qr-token";

const tokens = createQrTokens("a".repeat(32));

describe("QR tokens", () => {
  it("accepts this minute's and last minute's code", () => {
    const shown = new Date(600_000);
    const code = tokens.current("e1", shown);
    expect(tokens.verify("e1", code, new Date(600_000 + 30_000))).toBe(true);
    expect(tokens.verify("e1", code, new Date(600_000 + 90_000))).toBe(true);
  });

  it("rejects old codes, other events and other secrets", () => {
    const code = tokens.current("e1", new Date(600_000));
    expect(tokens.verify("e1", code, new Date(600_000 + 150_000))).toBe(false);
    expect(tokens.verify("e2", code, new Date(600_000))).toBe(false);
    expect(createQrTokens("b".repeat(32)).verify("e1", code, new Date(600_000))).toBe(false);
    expect(tokens.verify("e1", "short", new Date(600_000))).toBe(false);
  });
});
