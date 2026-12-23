import { koreaDay, practiceDate, practiceStreak, skillBands } from "@fluentloop/core";
import {
  listCompletedPractice,
  listRecentNotebook,
  listSkillEstimates,
  listUserQuizProgress,
} from "@fluentloop/db";

import { getDb } from "./db";
import type { Member } from "./member";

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
};

export type ProgressView = {
  today: string;
  streak: number;
  practicedToday: boolean;
  skills: ReturnType<typeof skillBands>;
  mistakes: { term: string; example: string }[];
  daily: DailyPracticeDay[];
  meetup: MeetupPracticeDay[];
};

export async function loadProgress(member: Member): Promise<ProgressView> {
  const db = getDb();
  const today = practiceDate(new Date());
  let daily: DailyPracticeDay[] = [];
  let meetup: MeetupPracticeDay[] = [];
  let skills: ProgressView["skills"] = skillBands([]);
  let mistakes: ProgressView["mistakes"] = [];
  try {
    const [practice, quizzes, estimates] = await Promise.all([
      listCompletedPractice(db, member.userId),
      listUserQuizProgress(db, member.groupId, member.userId),
      listSkillEstimates(db, member.userId),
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
    }));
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
  };
}
