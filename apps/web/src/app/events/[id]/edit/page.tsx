import { notFound } from "next/navigation";

import { ActivityBar } from "@/components/activity-bar";
import { loadEventDetail } from "@/lib/events";
import { memberOrRedirect } from "@/lib/member";

import { EventForm } from "../../event-form";

export const dynamic = "force-dynamic";

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const member = await memberOrRedirect("events.manage");
  const { id } = await params;
  const event = await loadEventDetail(member, id);
  if (!event) notFound();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-12">
      <ActivityBar
        fallbackHref={`/events/${id}`}
        endHref={`/events/${id}`}
        endLabel="End editing"
      />
      <h1 className="mb-6 text-2xl font-bold tracking-tight">Edit event</h1>
      <EventForm eventId={id} initial={event.form} />
    </main>
  );
}
