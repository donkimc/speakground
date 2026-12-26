import { canSeeMemberActivity } from "@fluentloop/core";
import { KoreanHint } from "@fluentloop/ui";
import { notFound } from "next/navigation";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { MemberChatButton } from "@/components/member-chat-button";
import { currentLocale } from "@/lib/current-locale";
import { memberOrRedirect } from "@/lib/member";
import { loadMemberActivity } from "@/lib/members";

export const dynamic = "force-dynamic";

export default async function MemberDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const member = await memberOrRedirect();
  if (!canSeeMemberActivity(member.role)) notFound();
  const { userId } = await params;
  const detail = await loadMemberActivity(member, userId);
  if (!detail) notFound();
  const locale = await currentLocale();
  const ko = locale === "ko";

  const rows = [
    {
      label: ko ? "마지막 로그인" : "Last login",
      value: detail.lastLogin ?? (ko ? "기록 없음" : "No record"),
    },
    {
      label: ko ? "참여한 모임" : "Events participated",
      value: String(detail.eventsParticipated),
    },
    { label: ko ? "영어 레벨" : "English level", value: detail.englishLevel },
    { label: ko ? "공부한 횟수" : "Times studied", value: String(detail.studyCount) },
    { label: ko ? "로그인한 횟수" : "Times logged in", value: String(detail.loginCount) },
    { label: ko ? "가입한 때" : "Joined", value: detail.signedIn },
  ];

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar fallbackHref="/me/members" endHref="/me/members" endLabel="End" />
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">{detail.name}</h1>
        {locale === "en" ? <KoreanHint>호스트만 이 기록을 볼 수 있어요.</KoreanHint> : null}
      </div>
      {detail.userId !== member.userId ? (
        <div className="mb-6">
          <MemberChatButton
            userId={detail.userId}
            chat={detail.chat}
            roomId={detail.roomId}
            host
            locale={locale}
          />
        </div>
      ) : null}
      <dl className="divide-y divide-border rounded-lg border border-border bg-card">
        {rows.map((row) => (
          <div key={row.label} className="flex items-start justify-between gap-3 px-4 py-3">
            <dt className="text-sm text-muted-foreground">{row.label}</dt>
            <dd className="text-right font-medium">{row.value}</dd>
          </div>
        ))}
      </dl>
      <section className="mt-8 space-y-3" aria-labelledby="sign-ins-heading">
        <h2 id="sign-ins-heading" className="text-lg font-semibold">
          {ko ? "로그인한 때" : "Sign-in times"}
        </h2>
        {detail.signIns.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {ko ? "아직 로그인 기록이 없어요." : "No sign-in times yet."}
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {detail.signIns.map((when, index) => (
              <li key={`${when}-${index}`} className="px-4 py-3 text-sm">
                {when}
              </li>
            ))}
          </ul>
        )}
      </section>
      <AppNav />
    </main>
  );
}
