"use client";

import { monthOf } from "@fluentloop/core";
import Link from "next/link";
import { useMemo, useState } from "react";

import { MonthCalendar } from "@/components/month-calendar";

export type ScheduleEvent = {
  id: string;
  date: string;
  title: string;
  topic: string;
  timeLabel: string;
  cancelled: boolean;
  going: boolean;
};

export function ScheduleCalendar({
  today,
  events,
  locale,
}: {
  today: string;
  events: ScheduleEvent[];
  locale: "en" | "ko";
}) {
  const [month, setMonth] = useState(monthOf(today));
  const [selected, setSelected] = useState(today);
  const marks = useMemo(() => {
    const next: Record<string, { event?: boolean }> = {};
    for (const event of events) {
      next[event.date] = { event: true };
    }
    return next;
  }, [events]);
  const dayEvents = events.filter((event) => event.date === selected);

  return (
    <div className="space-y-4">
      <MonthCalendar
        month={month}
        today={today}
        selected={selected}
        marks={marks}
        previousLabel={locale === "ko" ? "이전" : "Prev"}
        nextLabel={locale === "ko" ? "다음" : "Next"}
        onMonthChange={(next) => {
          setMonth(next);
          setSelected(next === monthOf(today) ? today : `${next}-01`);
        }}
        onSelect={(date) => {
          setSelected(date);
          setMonth(monthOf(date));
        }}
      />
      <div className="space-y-3 rounded-lg border border-border bg-card px-4 py-3">
        <p className="text-sm font-medium">{selected}</p>
        {dayEvents.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {locale === "ko" ? "이 날에는 모임이 없어요." : "No meetup on this day."}
          </p>
        ) : (
          <ul className="space-y-3">
            {dayEvents.map((event) => (
              <li key={event.id}>
                <Link
                  href={`/events/${event.id}`}
                  className="block focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <span className="block text-sm text-muted-foreground">{event.timeLabel}</span>
                  <span className="block font-medium">{event.title}</span>
                  {event.topic ? (
                    <span className="block text-sm text-muted-foreground">{event.topic}</span>
                  ) : null}
                  {event.cancelled ? (
                    <span className="block text-sm text-muted-foreground">
                      {locale === "ko" ? "취소됨" : "Cancelled"}
                    </span>
                  ) : event.going ? (
                    <span className="block text-sm text-muted-foreground">
                      {locale === "ko" ? "참석 예정" : "You're going"}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
