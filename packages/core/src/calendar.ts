import { practiceDate } from "./practice";

const MONTH = /^(\d{4})-(\d{2})$/;
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

export type CalendarCell = {
  date: string;
  day: number;
  inMonth: boolean;
};

/** Korea calendar day for a stored instant. */
export function koreaDay(instant: Date): string {
  return practiceDate(instant);
}

/** `YYYY-MM` for a Korea calendar day. */
export function monthOf(date: string): string {
  return date.slice(0, 7);
}

/** Move a `YYYY-MM` month forward or back. */
export function shiftMonth(month: string, delta: number): string {
  const match = MONTH.exec(month);
  if (!match) return month;
  const year = Number(match[1]);
  const mon = Number(match[2]);
  const shifted = new Date(Date.UTC(year, mon - 1 + delta, 1));
  const nextYear = shifted.getUTCFullYear();
  const nextMonth = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  return `${nextYear}-${nextMonth}`;
}

/** English month title, e.g. December 2026. */
export function monthTitle(month: string): string {
  const match = MONTH.exec(month);
  if (!match) return month;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function isoDay(year: number, monthIndex: number, day: number): string {
  const date = new Date(Date.UTC(year, monthIndex, day));
  return date.toISOString().slice(0, 10);
}

/**
 * Six Sunday-start weeks covering `month`.
 * Leading and trailing days belong to the neighbouring months.
 */
export function monthCells(month: string): CalendarCell[] {
  const match = MONTH.exec(month);
  if (!match) return [];
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const firstWeekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i += 1) {
    const offset = i - firstWeekday;
    const date = isoDay(year, monthIndex, 1 + offset);
    cells.push({
      date,
      day: Number(date.slice(-2)),
      inMonth: date.startsWith(month),
    });
  }
  return cells;
}

/** True when `value` is a real calendar day. */
export function isCalendarDay(value: string): boolean {
  const match = DAY.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}
