"use client";

import type { Locale } from "@fluentloop/core";
import { monthOf, PRACTICE_QUESTION_COUNT } from "@fluentloop/core";
import Link from "next/link";
import { useMemo, useState } from "react";

import { MonthCalendar } from "@/components/month-calendar";
import type {
  DailyPracticeDay,
  MeetupPracticeDay,
  PlacementPracticeDay,
  TalkPracticeDay,
  VoicePracticeDay,
} from "@/lib/progress";

const TOPIC_LABEL: Record<string, string> = {
  "daily-life": "daily life",
  work: "work",
  travel: "travel",
  "small-talk": "small talk",
  opinions: "opinions",
};

function labels(locale: Locale) {
  if (locale === "ko") {
    return {
      prev: "이전",
      next: "다음",
      daily: "매일 연습",
      meetup: "모임 공부",
      talk: "AI 대화",
      voice: "음성 연습",
      placement: "레벨 테스트",
      empty: "이 날에는 마친 공부가 없어요.",
      dailyLine: "매일 연습",
      talkLine: "AI 대화",
      voiceLine: "음성 연습",
      placementLine: "레벨 테스트를 마쳤어요",
      turns: "번 말함",
    };
  }
  return {
    prev: "Prev",
    next: "Next",
    daily: "Daily practice",
    meetup: "Meetup study",
    talk: "AI conversation",
    voice: "Voice practice",
    placement: "Placement test",
    empty: "No study finished on this day.",
    dailyLine: "Daily practice",
    talkLine: "AI conversation",
    voiceLine: "Voice practice",
    placementLine: "Placement test finished",
    turns: "turns",
  };
}

export function ProgressCalendar({
  today,
  daily,
  meetup,
  talk,
  voice,
  placement,
  locale,
}: {
  today: string;
  daily: DailyPracticeDay[];
  meetup: MeetupPracticeDay[];
  talk: TalkPracticeDay[];
  voice: VoicePracticeDay[];
  placement: PlacementPracticeDay[];
  locale: Locale;
}) {
  const copy = labels(locale);
  const [month, setMonth] = useState(monthOf(today));
  const [selected, setSelected] = useState(today);
  const marks = useMemo(() => {
    const next: Record<
      string,
      { daily?: boolean; meetup?: boolean; talk?: boolean; voice?: boolean; placement?: boolean }
    > = {};
    for (const row of daily) next[row.date] = { ...next[row.date], daily: true };
    for (const row of meetup) next[row.date] = { ...next[row.date], meetup: true };
    for (const row of talk) next[row.date] = { ...next[row.date], talk: true };
    for (const row of voice) next[row.date] = { ...next[row.date], voice: true };
    for (const row of placement) next[row.date] = { ...next[row.date], placement: true };
    return next;
  }, [daily, meetup, placement, talk, voice]);
  const dayDaily = daily.filter((row) => row.date === selected);
  const dayMeetup = meetup.filter((row) => row.date === selected);
  const dayTalk = talk.filter((row) => row.date === selected);
  const dayVoice = voice.filter((row) => row.date === selected);
  const dayPlacement = placement.filter((row) => row.date === selected);
  const empty =
    dayDaily.length === 0 &&
    dayMeetup.length === 0 &&
    dayTalk.length === 0 &&
    dayVoice.length === 0 &&
    dayPlacement.length === 0;

  return (
    <div className="space-y-4">
      <MonthCalendar
        month={month}
        today={today}
        selected={selected}
        marks={marks}
        previousLabel={copy.prev}
        nextLabel={copy.next}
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
          {copy.daily}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
          {copy.meetup}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-ring" aria-hidden="true" />
          {copy.talk}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-danger" aria-hidden="true" />
          {copy.voice}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-foreground" aria-hidden="true" />
          {copy.placement}
        </li>
      </ul>
      <div className="space-y-3 rounded-lg border border-border bg-card px-4 py-3">
        <p className="text-sm font-medium">{selected}</p>
        {empty ? <p className="text-sm text-muted-foreground">{copy.empty}</p> : null}
        {dayDaily.map((row) => (
          <p key={`daily-${row.date}`} className="text-sm">
            {copy.dailyLine} · {TOPIC_LABEL[row.topic] ?? row.topic} · {row.score} of{" "}
            {PRACTICE_QUESTION_COUNT}
          </p>
        ))}
        {dayMeetup.map((row) => (
          <p key={row.eventId} className="text-sm">
            <Link href={`/events/${row.eventId}/study`} className="font-medium text-primary">
              {row.title}
            </Link>
            {row.topic ? ` · ${row.topic}` : ""} · {row.score} of {row.total}
          </p>
        ))}
        {dayTalk.map((row) => (
          <p key={`talk-${row.eventId}`} className="text-sm">
            <Link href={`/events/${row.eventId}/talk`} className="font-medium text-primary">
              {copy.talkLine}
            </Link>
            {` · ${row.title}`}
            {row.topic ? ` · ${row.topic}` : ""} · {row.turns} {copy.turns}
          </p>
        ))}
        {dayVoice.map((row) => (
          <p key={`voice-${row.eventId}`} className="text-sm">
            <Link href={`/events/${row.eventId}/study`} className="font-medium text-primary">
              {copy.voiceLine}
            </Link>
            {` · ${row.title}`}
            {row.topic ? ` · ${row.topic}` : ""}
          </p>
        ))}
        {dayPlacement.map((row) => (
          <p key={row.id} className="text-sm">
            {copy.placementLine}
          </p>
        ))}
      </div>
    </div>
  );
}
