import { ActivityBar } from "@/components/activity-bar";
import { SiteHeader } from "@/components/site-header";
import { currentLocale } from "@/lib/current-locale";
import { memberOrRedirect } from "@/lib/member";

import { PracticeSession } from "./practice-session";

export const dynamic = "force-dynamic";

export default async function PracticePage() {
  const { showKorean } = await memberOrRedirect("study.use");
  const locale = await currentLocale();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-12">
      <SiteHeader />
      <ActivityBar fallbackHref="/" endHref="/" endLabel="End practice" />
      <PracticeSession
        showKorean={showKorean}
        quitLabel={locale === "ko" ? "연습 그만하기" : "Quit practice"}
      />
    </main>
  );
}
