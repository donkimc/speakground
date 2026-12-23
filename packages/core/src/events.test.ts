import { describe, expect, it } from "vitest";

import {
  canAssignEventHost,
  canSeeEvent,
  formatEventTime,
  normalizeMeetingUrl,
  parseKoreaDateTime,
  participationSeatCount,
  rsvpOpen,
  rsvpStatusFor,
  seatsOpen,
  seatsToFill,
  seriesStarts,
  toKoreaDateTimeInput,
} from "./events";

describe("Korea date-time input", () => {
  it("reads datetime-local values as Korea time", () => {
    expect(parseKoreaDateTime("2026-12-20T19:00")?.toISOString()).toBe("2026-12-20T10:00:00.000Z");
  });

  it("round-trips", () => {
    const date = new Date("2026-12-31T16:30:00.000Z");
    expect(toKoreaDateTimeInput(date)).toBe("2027-01-01T01:30");
    expect(parseKoreaDateTime("2027-01-01T01:30")?.getTime()).toBe(date.getTime());
  });

  it("rejects bad input", () => {
    expect(parseKoreaDateTime("2026-02-31T19:00")).toBeNull();
    expect(parseKoreaDateTime("tomorrow")).toBeNull();
  });
});

function koreaTime(value: string): Date {
  const date = parseKoreaDateTime(value);
  if (!date) throw new Error(`bad test date ${value}`);
  return date;
}

describe("seriesStarts", () => {
  const first = koreaTime("2026-12-19T19:00");
  const inKorea = (dates: Date[]) => dates.map(toKoreaDateTimeInput);

  it("makes one event for once", () => {
    expect(seriesStarts(first, "once", 6)).toHaveLength(1);
  });

  it("repeats weekly and every two weeks", () => {
    expect(inKorea(seriesStarts(first, "weekly", 3))).toEqual([
      "2026-12-19T19:00",
      "2026-12-26T19:00",
      "2027-01-02T19:00",
    ]);
    expect(inKorea(seriesStarts(first, "biweekly", 2))).toEqual([
      "2026-12-19T19:00",
      "2027-01-02T19:00",
    ]);
  });

  it("repeats monthly and clamps to short months", () => {
    const end = koreaTime("2027-01-31T10:00");
    expect(inKorea(seriesStarts(end, "monthly", 3))).toEqual([
      "2027-01-31T10:00",
      "2027-02-28T10:00",
      "2027-03-31T10:00",
    ]);
  });

  it("caps a series at 6 events", () => {
    expect(seriesStarts(first, "weekly", 20)).toHaveLength(6);
    expect(seriesStarts(first, "weekly", 0)).toHaveLength(1);
  });
});

describe("RSVP capacity", () => {
  it("waitlists once full", () => {
    expect(rsvpStatusFor(null, 100)).toBe("going");
    expect(rsvpStatusFor(10, 9)).toBe("going");
    expect(rsvpStatusFor(10, 10)).toBe("waitlist");
  });

  it("fills open seats from the waitlist", () => {
    expect(seatsToFill(10, 9, 3)).toBe(1);
    expect(seatsToFill(10, 10, 3)).toBe(0);
    expect(seatsToFill(null, 50, 3)).toBe(3);
    expect(seatsToFill(10, 2, 0)).toBe(0);
  });

  it("closes RSVPs when the event ends or is cancelled", () => {
    const endsAt = new Date("2026-12-20T12:00:00Z");
    expect(rsvpOpen({ status: "scheduled", endsAt }, new Date("2026-12-20T11:00:00Z"))).toBe(true);
    expect(rsvpOpen({ status: "scheduled", endsAt }, new Date("2026-12-20T12:00:00Z"))).toBe(false);
    expect(rsvpOpen({ status: "cancelled", endsAt }, new Date("2026-12-19T00:00:00Z"))).toBe(false);
  });
});

describe("event hosts", () => {
  it("lets a meetup host name someone who is going, without touching a group role", () => {
    expect(
      canAssignEventHost({
        actorIsEventHost: true,
        targetStatus: "going",
        targetIsEventHost: false,
      }),
    ).toBe(true);
    expect(
      canAssignEventHost({
        actorIsEventHost: true,
        targetStatus: "waitlist",
        targetIsEventHost: false,
      }),
    ).toBe(false);
    expect(
      canAssignEventHost({
        actorIsEventHost: false,
        targetStatus: "going",
        targetIsEventHost: false,
      }),
    ).toBe(false);
    expect(
      canAssignEventHost({
        actorIsEventHost: true,
        targetStatus: "going",
        targetIsEventHost: true,
      }),
    ).toBe(false);
  });
});

describe("who can see a meetup", () => {
  it("hides a private meetup until someone is invited", () => {
    expect(canSeeEvent({ visibility: "public", canManage: false, invited: false })).toBe(true);
    expect(canSeeEvent({ visibility: "private", canManage: false, invited: false })).toBe(false);
    expect(canSeeEvent({ visibility: "private", canManage: false, invited: true })).toBe(true);
    expect(canSeeEvent({ visibility: "private", canManage: true, invited: false })).toBe(true);
  });

  it("counts only participation seats, not audit RSVPs", () => {
    expect(
      participationSeatCount([
        { attendance: "participation" },
        { attendance: "audit" },
        { attendance: "participation" },
      ]),
    ).toBe(2);
    expect(participationSeatCount([{ attendance: "audit" }])).toBe(0);
    expect(participationSeatCount([])).toBe(0);
  });

  it("treats zero seats as closed and keeps a meeting link to http(s)", () => {
    expect(seatsOpen(0)).toBe(false);
    expect(seatsOpen(null)).toBe(true);
    expect(seatsOpen(4)).toBe(true);
    expect(normalizeMeetingUrl("https://meet.example.com/room")).toBe(
      "https://meet.example.com/room",
    );
    expect(normalizeMeetingUrl("javascript:alert(1)")).toBeNull();
  });
});

describe("formatEventTime", () => {
  it("shows Korea time", () => {
    expect(formatEventTime(new Date("2026-12-20T10:00:00Z"))).toBe("Sun, Dec 20 · 7:00 PM");
  });
});
