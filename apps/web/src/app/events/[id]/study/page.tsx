import { notFound } from "next/navigation";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { memberOrRedirect } from "@/lib/member";
import { loadStudy } from "@/lib/study";

import { StudyPackView } from "./study-pack-view";

export const dynamic = "force-dynamic";

export default async function StudyPage({ params }: { params: Promise<{ id: string }> }) {
  const member = await memberOrRedirect("study.use");
  const { id } = await params;
  const view = await loadStudy(member, id);
  if (!view) notFound();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col pt-12 pb-28">
      <ActivityBar fallbackHref={`/events/${id}`} endHref={`/events/${id}`} endLabel="End study" />
      <StudyPackView view={view} showKorean={member.showKorean} />
      <AppNav />
    </main>
  );
}
