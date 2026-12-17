import { KoreanHint } from "@fluentloop/ui";
import { notFound } from "next/navigation";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { HandoutView } from "@/components/handout-view";
import { loadEventDetail } from "@/lib/events";
import { memberOrRedirect } from "@/lib/member";

export const dynamic = "force-dynamic";

export default async function OutlinePage({ params }: { params: Promise<{ id: string }> }) {
  const member = await memberOrRedirect();
  const { id } = await params;
  const event = await loadEventDetail(member, id);
  if (!event?.form.handoutMd) notFound();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 pt-12 pb-28">
      <ActivityBar fallbackHref={`/events/${id}`} endHref={`/events/${id}`} endLabel="End" />
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">{event.title}</h1>
        <p className="text-muted-foreground">Topic outline</p>
        <KoreanHint>주제 개요예요.</KoreanHint>
      </div>
      <HandoutView markdown={event.form.handoutMd} />
      <AppNav />
    </main>
  );
}
