import { KoreanHint } from "@fluentloop/ui";
import Link from "next/link";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { ProgressCalendar } from "@/components/progress-calendar";
import { currentLocale } from "@/lib/current-locale";
import { memberOrRedirect } from "@/lib/member";
import { loadProgress } from "@/lib/progress";

export const dynamic = "force-dynamic";

const SKILL_LABEL = {
  grammar: "Grammar",
  vocabulary: "Vocabulary",
  reading: "Reading",
  listening: "Listening",
  writing: "Writing",
} as const;

export default async function ProgressPage() {
  const learner = await memberOrRedirect("study.use");
  const locale = await currentLocale();
  const progress = await loadProgress(learner);
  const streakLabel = progress.streak === 1 ? "1 day" : `${progress.streak} days`;
  const streakNote =
    progress.streak === 0
      ? "Finish a practice to start."
      : progress.practicedToday
        ? "You practiced today."
        : "Practice today to keep it going.";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar fallbackHref="/study" endHref="/study" endLabel="End" />
      <div className="mb-8 space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Progress</h1>
        <p className="text-muted-foreground">
          Your streak, practice calendar, levels, and recent misses.
        </p>
        <KoreanHint>연속 일수, 연습 달력, 실력, 최근에 틀린 표현입니다.</KoreanHint>
      </div>

      <section className="mb-8 space-y-3" aria-labelledby="practice-calendar-heading">
        <h2 id="practice-calendar-heading" className="text-sm font-medium text-primary">
          Practice calendar
        </h2>
        <p className="text-sm text-muted-foreground">
          Daily practice, meetup study, AI conversation, voice practice, and placement, by day.
        </p>
        <KoreanHint>
          날짜별로 마친 매일 연습, 모임 공부, AI 대화, 음성 연습, 레벨 테스트예요.
        </KoreanHint>
        <ProgressCalendar
          today={progress.today}
          daily={progress.daily}
          meetup={progress.meetup}
          talk={progress.talk}
          voice={progress.voice}
          placement={progress.placement}
          locale={locale}
        />
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-medium text-primary">Streak</h2>
        <p className="text-3xl font-bold tracking-tight">{streakLabel}</p>
        <p className="text-sm text-muted-foreground">{streakNote}</p>
        <KoreanHint>연습을 끝까지 마친 날이 이어집니다.</KoreanHint>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-sm font-medium text-primary">Levels</h2>
        <ul className="space-y-2">
          {progress.skills.map((row) => (
            <li
              key={row.skill}
              className="flex min-h-11 items-center justify-between rounded-lg border border-border bg-card px-4"
            >
              <span>{SKILL_LABEL[row.skill]}</span>
              <span className="font-medium">{row.band ?? "Not yet"}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-sm font-medium text-primary">Recent mistakes</h2>
        {progress.mistakes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Missed phrases show up after practice.</p>
        ) : (
          <ul className="space-y-3">
            {progress.mistakes.map((mistake) => (
              <li
                key={mistake.term}
                className="space-y-1 rounded-lg border border-border bg-card px-4 py-3"
              >
                <p className="font-medium">{mistake.term}</p>
                <p className="text-sm text-muted-foreground">{mistake.example}</p>
              </li>
            ))}
          </ul>
        )}
        <Link href="/notebook" className="inline-block text-sm font-medium text-primary">
          Notebook
        </Link>
      </section>

      <AppNav />
    </main>
  );
}
