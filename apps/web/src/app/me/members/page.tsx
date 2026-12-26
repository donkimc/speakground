import { KoreanHint } from "@fluentloop/ui";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { MemberDirectory } from "@/components/member-directory";
import { currentLocale } from "@/lib/current-locale";
import { memberOrRedirect } from "@/lib/member";
import { loadMemberDirectory } from "@/lib/members";

export const dynamic = "force-dynamic";

export default async function MembersPage() {
  const member = await memberOrRedirect();
  const locale = await currentLocale();
  const directory = await loadMemberDirectory(member);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar fallbackHref="/me" endHref="/me" endLabel="End" />
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">
          {locale === "ko" ? "멤버" : "Members"}
        </h1>
        {locale === "en" ? <KoreanHint>그룹의 모든 멤버예요.</KoreanHint> : null}
      </div>
      <MemberDirectory
        members={directory.members}
        requests={directory.requests}
        admin={directory.admin}
        hostChat={directory.hostChat}
        viewerUserId={member.userId}
        locale={locale}
      />
      <AppNav />
    </main>
  );
}
