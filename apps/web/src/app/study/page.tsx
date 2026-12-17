import { Button, KoreanHint } from "@fluentloop/ui";
import Link from "next/link";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { listAiTalks } from "@/lib/ai-talk";
import { loadEventLists } from "@/lib/events";
import { readMemberLevel } from "@/lib/level";
import { memberOrRedirect } from "@/lib/member";
import { loadStudyHome } from "@/lib/study-review";

export const dynamic = "force-dynamic";

export default async function StudyPage() {
  const member = await memberOrRedirect("study.use");
  const [{ upcoming }, level, talks] = await Promise.all([
    loadEventLists(member),
    readMemberLevel(member.userId),
    listAiTalks(member),
  ]);
  const study = await loadStudyHome(member, upcoming);
  const streakLabel = study.streak === 1 ? "1 day" : `${study.streak} days`;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar fallbackHref="/" endHref="/" endLabel="End" />
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Study</h1>
        <p className="text-muted-foreground">Practice, your notebook, and what to review.</p>
        <KoreanHint>연습, 노트, 그리고 다시 볼 표현이에요.</KoreanHint>
      </div>

      <section className="space-y-2" aria-labelledby="status-heading">
        <h2 id="status-heading" className="text-lg font-semibold">
          Your study
        </h2>
        <p className="text-sm text-muted-foreground">English level</p>
        <p className="text-3xl font-bold tracking-tight">{level}</p>
        <p className="text-sm">
          Streak: <span className="font-medium">{streakLabel}</span>
          {study.practicedToday ? " · Practiced today" : " · Not practiced today"}
        </p>
        <KoreanHint>연속으로 연습한 날과 오늘의 연습 여부예요.</KoreanHint>
      </section>

      <div className="mt-6 flex flex-col gap-3">
        <Button asChild className="w-full">
          <Link href="/practice">Today&apos;s practice</Link>
        </Button>
        <Button asChild variant="secondary" className="w-full">
          <Link href="/notebook">Notebook</Link>
        </Button>
        <Button asChild variant="secondary" className="w-full">
          <Link href="/progress">Progress</Link>
        </Button>
      </div>

      {talks.length > 0 ? (
        <section className="mt-8 space-y-3" aria-labelledby="ai-talk-heading">
          <h2 id="ai-talk-heading" className="text-lg font-semibold">
            AI conversation
          </h2>
          <KoreanHint>스터디 팩이 만들어진 뒤, 주제로 영어 대화를 이어 가요.</KoreanHint>
          <ul className="space-y-3">
            {talks.map((talk) => (
              <li key={talk.eventId}>
                <Button asChild variant="secondary" className="w-full">
                  <Link href={`/events/${talk.eventId}/talk`}>
                    {talk.title}
                    {talk.topic ? ` · ${talk.topic}` : ""}
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-8 space-y-3" aria-labelledby="review-heading">
        <h2 id="review-heading" className="text-lg font-semibold">
          Review
        </h2>
        <KoreanHint>다시 보면 좋은 단어와 표현이에요.</KoreanHint>
        {study.review.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Finish a practice or a meetup study pack, and phrases to review will show up here.
          </p>
        ) : (
          <ul className="space-y-3">
            {study.review.map((item) => (
              <li
                key={item.term}
                className="space-y-1 rounded-lg border border-border bg-card px-4 py-3"
              >
                <p className="font-medium">{item.term}</p>
                <p className="text-sm text-muted-foreground">{item.example}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <AppNav />
    </main>
  );
}
