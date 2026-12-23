import { can } from "@fluentloop/core";
import { Button, KoreanHint } from "@fluentloop/ui";
import Link from "next/link";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { EventSummaryCard } from "@/components/event-summary-card";
import { COPY } from "@/lib/copy";
import { currentLocale } from "@/lib/current-locale";
import { loadEventLists } from "@/lib/events";
import { memberOrRedirect } from "@/lib/member";

export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const member = await memberOrRedirect();
  const locale = await currentLocale();
  const copy = COPY[locale];
  const { upcoming, past } = await loadEventLists(member);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar fallbackHref="/" endHref="/" endLabel={copy.end} />
      <div className="mb-6 flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">{copy.events}</h1>
          {locale === "en" ? <KoreanHint>모임 일정</KoreanHint> : null}
        </div>
        {can(member.role, "active", "events.manage") ? (
          <Button asChild size="sm">
            <Link href="/events/new">{copy.createMeetup}</Link>
          </Button>
        ) : null}
      </div>

      <section className="space-y-3" aria-labelledby="upcoming-heading">
        <h2 id="upcoming-heading" className="text-lg font-semibold">
          {locale === "ko" ? "다가오는 모임" : "Upcoming"}
        </h2>
        {upcoming.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {locale === "ko" ? "아직 잡힌 모임이 없어요." : "No meetups scheduled yet."}
          </p>
        ) : (
          <ul className="space-y-3">
            {upcoming.map((event) => (
              <li key={event.id}>
                <EventSummaryCard event={event} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {past.length > 0 ? (
        <section className="mt-10 space-y-3" aria-labelledby="past-heading">
          <h2 id="past-heading" className="text-lg font-semibold">
            {locale === "ko" ? "지난 모임" : "Past"}
          </h2>
          <ul className="space-y-3">
            {past.map((event) => (
              <li key={event.id}>
                <EventSummaryCard event={event} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <AppNav />
    </main>
  );
}
