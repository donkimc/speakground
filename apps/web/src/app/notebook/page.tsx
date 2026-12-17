import { KoreanHint } from "@fluentloop/ui";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { SiteHeader } from "@/components/site-header";
import { memberOrRedirect } from "@/lib/member";
import { loadNotebook } from "@/lib/notebook";

import { NotebookList } from "./notebook-list";

export const dynamic = "force-dynamic";

export default async function NotebookPage() {
  const learner = await memberOrRedirect("study.use");

  let entries: Awaited<ReturnType<typeof loadNotebook>> = [];
  try {
    entries = await loadNotebook(learner.userId);
  } catch (error) {
    console.error("[notebook]", error instanceof Error ? error.message : error);
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <SiteHeader />
      <ActivityBar fallbackHref="/" endHref="/" endLabel="End" />
      <div className="mb-8 space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Notebook</h1>
        <p className="text-muted-foreground">Phrases from answers you missed, ready to review.</p>
        <KoreanHint>틀린 문제에서 나온 표현이 여기에 모입니다.</KoreanHint>
      </div>
      {entries.length === 0 ? (
        <p className="text-muted-foreground">
          Nothing saved yet. Finish today&apos;s practice first.
        </p>
      ) : (
        <NotebookList entries={entries} />
      )}
      <AppNav />
    </main>
  );
}
