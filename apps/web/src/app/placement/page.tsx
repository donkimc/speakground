import { ActivityBar } from "@/components/activity-bar";
import { SiteHeader } from "@/components/site-header";
import { currentLocale } from "@/lib/current-locale";
import { memberOrRedirect } from "@/lib/member";
import { loadPlacement } from "@/lib/placement";

import { PlacementTest } from "./placement-test";

export const dynamic = "force-dynamic";

export default async function PlacementPage() {
  const member = await memberOrRedirect("study.use");
  const view = await loadPlacement(member.userId);
  const locale = await currentLocale();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-12">
      <SiteHeader />
      <ActivityBar fallbackHref="/me" endHref="/" endLabel="End the test" />
      <PlacementTest
        initial={view}
        quitLabel={locale === "ko" ? "시험 그만하기" : "Quit the test"}
      />
    </main>
  );
}
