import { notFound } from "next/navigation";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { loadConversationReview } from "@/lib/conversation-review";
import { memberOrRedirect } from "@/lib/member";

import { ConversationReview } from "./conversation-review";

export const dynamic = "force-dynamic";

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const member = await memberOrRedirect();
  const { id } = await params;
  const view = await loadConversationReview(member, id);
  if (!view) notFound();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar fallbackHref={`/events/${id}`} endHref={`/events/${id}`} endLabel="End" />
      <ConversationReview view={view} showKorean={member.showKorean} />
      <AppNav />
    </main>
  );
}
