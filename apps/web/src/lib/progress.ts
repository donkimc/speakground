import {
  koreaDay,
  meetupPracticeTotal,
  practiceDate,
  practiceStreak,
  skillBands,
} from "@fluentloop/core";
import {
  listCompletedPlacements,
  listCompletedPractice,
  listRecentNotebook,
  listSkillEstimates,
  listUserAiTalkProgress,
  listUserQuizProgress,
  listUserTalkSessions,
} from "@fluentloop/db";

import { getDb } from "./db";
import type { Member } from "./member";

export type StudyProgressKind = "daily" | "meetup" | "talk" | "voice" | "placement";

export type DailyPracticeDay = {
  date: string;
  topic: string;
  score: number;
};

export type MeetupPracticeDay = {
  date: string;
  eventId: string;
  title: string;
  topic: string;
  score: number;
  total: number;
};

export type TalkPracticeDay = {
  date: string;
  eventId: string;
  title: string;
  topic: string;
  turns: number;
};

export type VoicePracticeDay = {
  date: string;
  eventId: string;
  title: string;
  topic: string;
};

export type PlacementPracticeDay = {
  date: string;
  id: string;
};

export type ProgressView = {
  today: string;
  streak: number;
  practicedToday: boolean;
  skills: ReturnType<typeof skillBands>;
  mistakes: { term: string; example: string }[];
  daily: DailyPracticeDay[];
  meetup: MeetupPracticeDay[];
  talk: TalkPracticeDay[];
  voice: VoicePracticeDay[];
  placement: PlacementPracticeDay[];
};

function talkDays(
  rows: { eventId: string; title: string; topic: string; createdAt: Date }[],
): TalkPracticeDay[] {
  const grouped = new Map<string, TalkPracticeDay>();
  for (const row of rows) {
    const date = koreaDay(row.createdAt);
    const key = `${date}:${row.eventId}`;
    const current = grouped.get(key);
    if (current) {
      current.turns += 1;
      continue;
    }
    grouped.set(key, {
      date,
      eventId: row.eventId,
      title: row.title,
      topic: row.topic,
      turns: 1,
    });
  }
  return [...grouped.values()];
}

export async function loadProgress(member: Member): Promise<ProgressView> {
  const db = getDb();
  const today = practiceDate(new Date());
  let daily: DailyPracticeDay[] = [];
  let meetup: MeetupPracticeDay[] = [];
  let talk: TalkPracticeDay[] = [];
  let voice: VoicePracticeDay[] = [];
  let placement: PlacementPracticeDay[] = [];
  let skills: ProgressView["skills"] = skillBands([]);
  let mistakes: ProgressView["mistakes"] = [];
  try {
    const [practice, quizzes, estimates, talks, voices, placements] = await Promise.all([
      listCompletedPractice(db, member.userId),
      listUserQuizProgress(db, member.groupId, member.userId),
      listSkillEstimates(db, member.userId),
      listUserAiTalkProgress(db, member.groupId, member.userId),
      listUserTalkSessions(db, member.groupId, member.userId),
      listCompletedPlacements(db, member.userId),
    ]);
    daily = practice.map((row) => ({
      date: row.practiceDate,
      topic: row.topic,
      score: row.score,
    }));
    meetup = quizzes.map((row) => ({
      date: koreaDay(row.completedAt),
      eventId: row.eventId,
      title: row.title,
      topic: row.topic,
      score: row.score,
      total: meetupPracticeTotal(row.answers),
    }));
    talk = talkDays(talks);
    voice = voices.map((row) => ({
      date: koreaDay(row.createdAt),
      eventId: row.eventId,
      title: row.title,
      topic: row.topic,
    }));
    placement = placements.flatMap((row) =>
      row.completedAt ? [{ date: koreaDay(row.completedAt), id: row.id }] : [],
    );
    skills = skillBands(estimates);
  } catch (error) {
    console.error("[progress]", error instanceof Error ? error.message : error);
  }
  try {
    const rows = await listRecentNotebook(db, member.userId, 5);
    mistakes = rows.map((row) => ({ term: row.term, example: row.example }));
  } catch (error) {
    console.error("[progress]", error instanceof Error ? error.message : error);
  }
  const dates = daily.map((row) => row.date);
  return {
    today,
    streak: practiceStreak(dates, today),
    practicedToday: dates.includes(today),
    skills,
    mistakes,
    daily,
    meetup,
    talk,
    voice,
    placement,
  };
}
