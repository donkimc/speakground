import { KoreanHint } from "@fluentloop/ui";
import { notFound } from "next/navigation";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { loadAiTalk } from "@/lib/ai-talk";
import { memberOrRedirect } from "@/lib/member";

import { TalkChat } from "./talk-chat";

export const dynamic = "force-dynamic";

export default async function EventTalkPage({ params }: { params: Promise<{ id: string }> }) {
  const member = await memberOrRedirect("study.use");
  const { id } = await params;
  const talk = await loadAiTalk(member, id);
  if (!talk) notFound();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar fallbackHref={`/events/${id}`} endHref={`/events/${id}`} endLabel="End" />
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">{talk.title}</h1>
        <p className="text-muted-foreground">
          Talk about {talk.topic}. The AI keeps asking questions. If a sentence is awkward, it
          shows a better way to say it.
        </p>
        <KoreanHint>AI가 주제로 질문을 이어 가고, 어색한 표현은 더 나은 말로 알려 줘요.</KoreanHint>
      </div>
      <TalkChat eventId={id} initialMessages={talk.messages} />
      <AppNav />
    </main>
  );
}
