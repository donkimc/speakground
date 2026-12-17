import { can } from "@fluentloop/core";
import { KoreanHint } from "@fluentloop/ui";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { SiteHeader } from "@/components/site-header";
import { loadHostHomeSlides } from "@/lib/home-slides";
import { loadHostView, loadReports } from "@/lib/host";
import { memberOrRedirect } from "@/lib/member";

import { GroupSettingsForm } from "./group-settings-form";
import { HomeSlideList } from "./home-slide-list";
import { HostTools } from "./host-tools";
import { ReportList } from "./report-list";

export const dynamic = "force-dynamic";

export default async function HostPage() {
  const actor = await memberOrRedirect("members.review");
  const canEditGroup = can(actor.role, "active", "group.settings");
  const canEditSlides = can(actor.role, "active", "photos.moderate");
  const [view, reports, homeSlides] = await Promise.all([
    loadHostView(actor, canEditGroup),
    loadReports(actor),
    canEditSlides ? loadHostHomeSlides(actor.groupId) : Promise.resolve(null),
  ]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <SiteHeader />
      <ActivityBar fallbackHref="/me" endHref="/me" endLabel="End" />
      <div className="mb-8 space-y-2">
        <p className="text-sm font-medium text-primary">{actor.groupName}</p>
        <h1 className="text-2xl font-bold tracking-tight">Host tools</h1>
        <p className="text-muted-foreground">Review new members and manage the group.</p>
        <KoreanHint>가입 신청을 확인하고 멤버를 관리하세요.</KoreanHint>
      </div>
      <div className="space-y-10">
        <HostTools
          applications={view.applications}
          members={view.members}
          canChangeRoles={can(actor.role, "active", "members.roles")}
        />
        <ReportList reports={reports} />
        {canEditSlides ? (
          <HomeSlideList slides={homeSlides ?? []} unavailable={homeSlides === null} />
        ) : null}
        {view.settings ? <GroupSettingsForm initial={view.settings} /> : null}
      </div>
      <AppNav />
    </main>
  );
}
