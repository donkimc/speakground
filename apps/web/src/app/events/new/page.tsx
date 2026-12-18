import { ActivityBar } from "@/components/activity-bar";
import { memberOrRedirect } from "@/lib/member";

import { EventForm } from "../event-form";

export const dynamic = "force-dynamic";

export default async function NewEventPage() {
  await memberOrRedirect("events.manage");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-12">
      <ActivityBar fallbackHref="/events" endHref="/events" endLabel="End" />
      <h1 className="mb-6 text-2xl font-bold tracking-tight">Create meetup</h1>
      <EventForm />
    </main>
  );
}
