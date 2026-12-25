"use client";

import { type CalendarCell, monthCells, monthTitle, shiftMonth } from "@fluentloop/core";
import { cn } from "@fluentloop/ui";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export type DayMarks = {
  daily?: boolean;
  meetup?: boolean;
  event?: boolean;
  talk?: boolean;
  voice?: boolean;
  placement?: boolean;
};

/** Month grid. Marks are dots under the day number. */
export function MonthCalendar({
  month,
  today,
  selected,
  marks,
  onMonthChange,
  onSelect,
  previousLabel,
  nextLabel,
}: {
  month: string;
  today: string;
  selected: string;
  marks: Record<string, DayMarks>;
  onMonthChange: (month: string) => void;
  onSelect: (date: string) => void;
  previousLabel: string;
  nextLabel: string;
}) {
  const cells = monthCells(month);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[14px] border-2 border-b-4 border-border bg-card text-sm font-bold text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          onClick={() => onMonthChange(shiftMonth(month, -1))}
        >
          {previousLabel}
        </button>
        <p className="text-center text-base font-semibold">{monthTitle(month)}</p>
        <button
          type="button"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[14px] border-2 border-b-4 border-border bg-card text-sm font-bold text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          onClick={() => onMonthChange(shiftMonth(month, 1))}
        >
          {nextLabel}
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1" aria-label={monthTitle(month)}>
        {WEEKDAYS.map((day) => (
          <div key={day} className="py-1 text-center text-xs font-medium text-muted-foreground">
            {day}
          </div>
        ))}
        {cells.map((cell) => (
          <DayButton
            key={cell.date}
            cell={cell}
            today={today}
            selected={selected}
            marks={marks[cell.date]}
            onSelect={onSelect}
          />
        ))}
      </div>
    </div>
  );
}

function DayButton({
  cell,
  today,
  selected,
  marks,
  onSelect,
}: {
  cell: CalendarCell;
  today: string;
  selected: string;
  marks?: DayMarks;
  onSelect: (date: string) => void;
}) {
  const isToday = cell.date === today;
  const isSelected = cell.date === selected;
  const labels = [
    marks?.daily ? "daily practice" : null,
    marks?.meetup ? "meetup study" : null,
    marks?.event ? "meetup" : null,
    marks?.talk ? "AI conversation" : null,
    marks?.voice ? "voice practice" : null,
    marks?.placement ? "placement test" : null,
  ].filter(Boolean);
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      aria-current={isToday ? "date" : undefined}
      aria-label={`${cell.date}${labels.length > 0 ? `, ${labels.join(", ")}` : ""}`}
      onClick={() => onSelect(cell.date)}
      className={cn(
        "flex min-h-11 flex-col items-center justify-center rounded-lg text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        cell.inMonth ? "text-foreground" : "text-muted-foreground",
        isSelected ? "bg-primary font-bold text-primary-foreground" : "bg-card",
        isToday && !isSelected ? "ring-2 ring-ring" : null,
      )}
    >
      <span>{cell.day}</span>
      <span className="mt-0.5 flex h-1.5 items-center gap-0.5" aria-hidden="true">
        {marks?.daily ? <span className="size-1.5 rounded-full bg-accent-foreground" /> : null}
        {marks?.meetup ? <span className="size-1.5 rounded-full bg-success" /> : null}
        {marks?.event ? <span className="size-1.5 rounded-full bg-primary" /> : null}
        {marks?.talk ? <span className="size-1.5 rounded-full bg-ring" /> : null}
        {marks?.voice ? <span className="size-1.5 rounded-full bg-danger" /> : null}
        {marks?.placement ? <span className="size-1.5 rounded-full bg-foreground" /> : null}
      </span>
    </button>
  );
}
