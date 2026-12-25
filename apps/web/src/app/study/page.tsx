import { Button, KoreanHint } from "@fluentloop/ui";
import Link from "next/link";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { MeetupStudyStrip } from "@/components/meetup-study-strip";
import { ProgressCalendar } from "@/components/progress-calendar";
import { listAiTalks } from "@/lib/ai-talk";
import { COPY } from "@/lib/copy";
import { currentLocale } from "@/lib/current-locale";
import { readMemberLevel } from "@/lib/level";
import { memberOrRedirect } from "@/lib/member";
import { loadProgress } from "@/lib/progress";
import { loadStudyHome } from "@/lib/study-review";

export const dynamic = "force-dynamic";

export default async function StudyPage() {
  const member = await memberOrRedirect("study.use");
  const locale = await currentLocale();
  const copy = COPY[locale];
  const [level, talks, study, progress] = await Promise.all([
    readMemberLevel(member.userId),
    listAiTalks(member),
    loadStudyHome(member),
    loadProgress(member),
  ]);
  const streakLabel =
    locale === "ko" ? `${study.streak}일` : study.streak === 1 ? "1 day" : `${study.streak} days`;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar fallbackHref="/" endHref="/" endLabel={copy.end} />
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">{copy.study}</h1>
        <p className="text-muted-foreground">
          {locale === "ko"
            ? "연습, 노트, 그리고 다시 볼 표현이에요."
            : "Practice, your notebook, and what to review."}
        </p>
        {locale === "en" ? <KoreanHint>연습, 노트, 그리고 다시 볼 표현이에요.</KoreanHint> : null}
      </div>

      <section className="space-y-2" aria-labelledby="status-heading">
        <h2 id="status-heading" className="text-lg font-semibold">
          {locale === "ko" ? "내 공부" : "Your study"}
        </h2>
        <p className="text-sm text-muted-foreground">
          {locale === "ko" ? "영어 레벨" : "English level"}
        </p>
        <p className="text-3xl font-bold tracking-tight">{level}</p>
        <p className="text-sm">
          {locale === "ko" ? "연속" : "Streak"}: <span className="font-medium">{streakLabel}</span>
          {study.practicedToday
            ? locale === "ko"
              ? " · 오늘 연습함"
              : " · Practiced today"
            : locale === "ko"
              ? " · 오늘 아직 연습 안 함"
              : " · Not practiced today"}
        </p>
        {locale === "en" ? (
          <KoreanHint>연속으로 연습한 날과 오늘의 연습 여부예요.</KoreanHint>
        ) : null}
      </section>

      <section className="mt-8 space-y-3" aria-labelledby="study-calendar-heading">
        <h2 id="study-calendar-heading" className="text-lg font-semibold">
          {locale === "ko" ? "공부 달력" : "Study calendar"}
        </h2>
        <p className="text-sm text-muted-foreground">
          {locale === "ko"
            ? "매일 연습, 모임 공부, AI 대화, 음성 연습, 레벨 테스트를 날짜별로 봐요."
            : "Daily practice, meetup study, AI conversation, voice practice, and placement, by day."}
        </p>
        {locale === "en" ? (
          <KoreanHint>
            매일 연습, 모임 공부, AI 대화, 음성 연습, 레벨 테스트를 날짜별로 봐요.
          </KoreanHint>
        ) : null}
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

      <div className="mt-6 flex flex-col gap-3">
        <Button asChild className="w-full">
          <Link href="/practice">{copy.todaysPractice}</Link>
        </Button>
        <Button asChild variant="secondary" className="w-full">
          <Link href="/notebook">{copy.notebook}</Link>
        </Button>
        <Button asChild variant="secondary" className="w-full">
          <Link href="/progress">{copy.progress}</Link>
        </Button>
      </div>

      <section className="mt-8 space-y-3" aria-labelledby="meetup-study-heading">
        <h2 id="meetup-study-heading" className="text-lg font-semibold">
          {copy.meetupStudy}
        </h2>
        {locale === "en" ? <KoreanHint>모임의 공부예요.</KoreanHint> : null}
        {study.meetupStudies.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {locale === "ko" ? "아직 공개된 모임 공부가 없어요." : "No meetup study is ready yet."}
          </p>
        ) : (
          <MeetupStudyStrip
            items={study.meetupStudies}
            openLabel={locale === "ko" ? "공부 열기" : "Open study"}
            doneLabel={locale === "ko" ? "연습을 마쳤어요" : "Practice finished"}
          />
        )}
      </section>

      {talks.length > 0 ? (
        <section className="mt-8 space-y-3" aria-labelledby="ai-talk-heading">
          <h2 id="ai-talk-heading" className="text-lg font-semibold">
            {locale === "ko" ? "AI 대화" : "AI conversation"}
          </h2>
          {locale === "en" ? (
            <KoreanHint>스터디 팩이 만들어진 뒤, 주제로 영어 대화를 이어 가요.</KoreanHint>
          ) : null}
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
          {locale === "ko" ? "다시 보기" : "Review"}
        </h2>
        {locale === "en" ? <KoreanHint>다시 보면 좋은 단어와 표현이에요.</KoreanHint> : null}
        {study.review.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {locale === "ko"
              ? "연습이나 모임 공부를 마치면 다시 볼 표현이 여기에 보여요."
              : "Finish a practice or a meetup study pack, and phrases to review will show up here."}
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
