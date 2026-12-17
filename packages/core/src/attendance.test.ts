import { describe, expect, it } from "vitest";

import {
  acceptedQrWindows,
  canCheckInWithQr,
  checkInOpen,
  qrRefreshIn,
  qrWindow,
} from "./attendance";

describe("QR windows", () => {
  it("changes every minute and accepts the previous minute", () => {
    const now = new Date(120_500);
    expect(qrWindow(now)).toBe(2);
    expect(acceptedQrWindows(now)).toEqual([2, 1]);
    expect(qrRefreshIn(now)).toBe(59_500);
  });
});

describe("canCheckInWithQr", () => {
  it("requires the host to authorize that member", () => {
    expect(canCheckInWithQr(false)).toBe(false);
    expect(canCheckInWithQr(true)).toBe(true);
  });
});

describe("checkInOpen", () => {
  const startsAt = new Date("2026-12-20T10:00:00Z");
  const event = { status: "scheduled", startsAt };

  it("opens an hour before and closes three hours after the start", () => {
    expect(checkInOpen(event, new Date("2026-12-20T08:59:00Z"))).toBe(false);
    expect(checkInOpen(event, new Date("2026-12-20T09:00:00Z"))).toBe(true);
    expect(checkInOpen(event, new Date("2026-12-20T13:00:00Z"))).toBe(true);
    expect(checkInOpen(event, new Date("2026-12-20T13:01:00Z"))).toBe(false);
  });

  it("stays closed for cancelled events", () => {
    expect(checkInOpen({ status: "cancelled", startsAt }, startsAt)).toBe(false);
  });
});
