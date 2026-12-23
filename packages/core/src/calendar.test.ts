import { describe, expect, it } from "vitest";

import { isCalendarDay, koreaDay, monthCells, monthOf, monthTitle, shiftMonth } from "./calendar";

describe("calendar month", () => {
  it("reads the Korea day of an instant", () => {
    expect(koreaDay(new Date("2026-12-23T15:30:00.000Z"))).toBe("2026-12-24");
  });

  it("moves across year ends", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(monthOf("2026-12-23")).toBe("2026-12");
    expect(monthTitle("2026-12")).toBe("December 2026");
  });

  it("builds six Sunday-start weeks", () => {
    const cells = monthCells("2026-12");
    expect(cells).toHaveLength(42);
    expect(cells[0]).toEqual({ date: "2026-11-29", day: 29, inMonth: false });
    expect(cells[2]).toEqual({ date: "2026-12-01", day: 1, inMonth: true });
    expect(cells[32]).toEqual({ date: "2026-12-31", day: 31, inMonth: true });
    expect(cells[33]?.inMonth).toBe(false);
  });

  it("rejects impossible days", () => {
    expect(isCalendarDay("2026-12-23")).toBe(true);
    expect(isCalendarDay("2026-02-31")).toBe(false);
  });
});
