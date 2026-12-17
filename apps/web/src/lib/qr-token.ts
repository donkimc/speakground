import { createHmac, timingSafeEqual } from "node:crypto";

import { acceptedQrWindows, qrWindow } from "@fluentloop/core";

/**
 * Signed, minute-scoped check-in codes. The key is derived from the auth secret
 * so no new secret is needed, and a code can't be forged without it.
 */
export function createQrTokens(secret: string) {
  const key = createHmac("sha256", secret).update("speakground:qr-check-in").digest();

  function sign(eventId: string, window: number): string {
    return createHmac("sha256", key)
      .update(`${eventId}:${window}`)
      .digest("base64url")
      .slice(0, 22);
  }

  return {
    current(eventId: string, now: Date): string {
      return sign(eventId, qrWindow(now));
    },
    verify(eventId: string, token: string, now: Date): boolean {
      const given = Buffer.from(token);
      return acceptedQrWindows(now).some((window) => {
        const expected = Buffer.from(sign(eventId, window));
        return given.length === expected.length && timingSafeEqual(given, expected);
      });
    },
  };
}
