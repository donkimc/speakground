import { Button } from "@fluentloop/ui";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { loadAiTalk } from "@/lib/ai-talk";
import { currentLocale } from "@/lib/current-locale";
import { memberOrRedirect } from "@/lib/member";
import { loadStudy } from "@/lib/study";

import { StudyPackView } from "./study-pack-view";

export const dynamic = "force-dynamic";

export default async function StudyPage({ params }: { params: Promise<{ id: string }> }) {
  const member = await memberOrRedirect("study.use");
  const { id } = await params;
  const [view, talk, locale] = await Promise.all([
    loadStudy(member, id),
    loadAiTalk(member, id),
    currentLocale(),
  ]);
  if (!view) notFound();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar fallbackHref={`/events/${id}`} endHref={`/events/${id}`} endLabel="End study" />
      {talk ? (
        <div className="mb-4">
          <Button asChild variant="secondary" className="w-full">
            <Link href={`/events/${id}/talk`}>Talk with AI</Link>
          </Button>
        </div>
      ) : null}
      <StudyPackView view={view} showKorean={member.showKorean} locale={locale} />
      <AppNav />
    </main>
  );
}
