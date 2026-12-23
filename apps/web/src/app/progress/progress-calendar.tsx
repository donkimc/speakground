"use client";

import { monthOf } from "@fluentloop/core";
import Link from "next/link";
import { useMemo, useState } from "react";

import { MonthCalendar } from "@/components/month-calendar";
import type { DailyPracticeDay, MeetupPracticeDay } from "@/lib/progress";

const TOPIC_LABEL: Record<string, string> = {
  "daily-life": "daily life",
  work: "work",
  travel: "travel",
  "small-talk": "small talk",
  opinions: "opinions",
};

export function ProgressCalendar({
  today,
  daily,
  meetup,
}: {
  today: string;
  daily: DailyPracticeDay[];
  meetup: MeetupPracticeDay[];
}) {
  const [month, setMonth] = useState(monthOf(today));
  const [selected, setSelected] = useState(today);
  const marks = useMemo(() => {
    const next: Record<string, { daily?: boolean; meetup?: boolean }> = {};
    for (const row of daily) {
      next[row.date] = { ...next[row.date], daily: true };
    }
    for (const row of meetup) {
      next[row.date] = { ...next[row.date], meetup: true };
    }
    return next;
  }, [daily, meetup]);
  const dayDaily = daily.filter((row) => row.date === selected);
  const dayMeetup = meetup.filter((row) => row.date === selected);

  return (
    <div className="space-y-4">
      <MonthCalendar
        month={month}
        today={today}
        selected={selected}
        marks={marks}
        previousLabel="Prev"
        nextLabel="Next"
        onMonthChange={(next) => {
          setMonth(next);
          setSelected(next === monthOf(today) ? today : `${next}-01`);
        }}
        onSelect={(date) => {
          setSelected(date);
          setMonth(monthOf(date));
        }}
      />
      <ul className="flex flex-wrap gap-3 text-sm text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-accent-foreground" aria-hidden="true" />
          Daily practice
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
          Meetup study
        </li>
      </ul>
      <div className="space-y-3 rounded-lg border border-border bg-card px-4 py-3">
        <p className="text-sm font-medium">{selected}</p>
        {dayDaily.length === 0 && dayMeetup.length === 0 ? (
          <p className="text-sm text-muted-foreground">No practice finished on this day.</p>
        ) : null}
        {dayDaily.map((row) => (
          <p key={`daily-${row.date}`} className="text-sm">
            Daily practice · {TOPIC_LABEL[row.topic] ?? row.topic} · {row.score} of 8
          </p>
        ))}
        {dayMeetup.map((row) => (
          <p key={row.eventId} className="text-sm">
            <Link href={`/events/${row.eventId}/study`} className="font-medium text-primary">
              {row.title}
            </Link>
            {row.topic ? ` · ${row.topic}` : ""} · {row.score} of 8
          </p>
        ))}
      </div>
    </div>
  );
}
