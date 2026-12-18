import { KoreanHint } from "@fluentloop/ui";
import { notFound } from "next/navigation";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { HandoutView } from "@/components/handout-view";
import { loadEventDetail } from "@/lib/events";
import { memberOrRedirect } from "@/lib/member";

import { DownloadPdf } from "./download-pdf";

export const dynamic = "force-dynamic";

export default async function OutlinePage({ params }: { params: Promise<{ id: string }> }) {
  const member = await memberOrRedirect();
  const { id } = await params;
  const event = await loadEventDetail(member, id);
  if (!event?.form.handoutMd) notFound();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 pt-12 pb-28 print:max-w-none print:bg-white print:p-0">
      <style>{`@media print { body { background: white !important; } }`}</style>
      <div className="print:hidden">
        <ActivityBar fallbackHref={`/events/${id}`} endHref={`/events/${id}`} endLabel="End" />
      </div>
      <div className="space-y-1 print:hidden">
        <h1 className="text-2xl font-bold tracking-tight">{event.title}</h1>
        <p className="text-muted-foreground">Topic outline</p>
        <KoreanHint>주제 개요예요. 인쇄 창에서 PDF로 저장하세요.</KoreanHint>
      </div>
      <div className="print:hidden">
        <DownloadPdf title={event.title} />
      </div>
      <HandoutView markdown={event.form.handoutMd} />
      <div className="print:hidden">
        <AppNav />
      </div>
    </main>
  );
}
