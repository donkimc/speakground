import { can, isProfileFruit, koreaDay, type Role } from "@fluentloop/core";
import { user } from "@fluentloop/db";
import { Badge, Button, KoreanHint } from "@fluentloop/ui";
import { eq } from "drizzle-orm";
import Link from "next/link";

import { AccountLinks } from "@/components/account-links";
import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { SignOutButton } from "@/components/sign-out-button";
import { COPY } from "@/lib/copy";
import { currentLocale } from "@/lib/current-locale";
import { getDb } from "@/lib/db";
import { loadScheduleEvents } from "@/lib/events";
import { readMemberLevel } from "@/lib/level";
import { memberOrRedirect } from "@/lib/member";

import { ProfileSettings } from "./profile-settings";
import { ScheduleCalendar } from "./schedule-calendar";

export const dynamic = "force-dynamic";

const ROLE_LABEL: Record<LocaleRole, Record<Role, string>> = {
  en: { host: "Host", cohost: "Cohost", member: "Member" },
  ko: { host: "호스트", cohost: "공동 호스트", member: "멤버" },
};

type LocaleRole = "en" | "ko";

export default async function MePage() {
  const member = await memberOrRedirect();
  const isHostTeam = can(member.role, "active", "members.review");
  const locale = await currentLocale();
  const db = getDb();
  const [profile, englishLevel, schedule] = await Promise.all([
    db
      .select({
        profileFruit: user.profileFruit,
        image: user.image,
        emailPrivate: user.emailPrivate,
        emailInvites: user.emailInvites,
        emailGroup: user.emailGroup,
      })
      .from(user)
      .where(eq(user.id, member.userId))
      .limit(1)
      .then((rows) => rows[0]),
    readMemberLevel(member.userId),
    loadScheduleEvents(member),
  ]);
  const today = koreaDay(new Date());

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar fallbackHref="/" endHref="/" endLabel={COPY[locale].end} />
      <div className="mb-8 space-y-2">
        <p className="text-sm font-medium text-primary">{member.groupName}</p>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          {profile?.image ? (
            // Custom pictures replace the fruit. The route only serves the signed-in group.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/profile/${member.userId}`}
              alt=""
              width={40}
              height={40}
              className="size-10 rounded-full object-cover"
            />
          ) : null}
          {member.displayName}
          <Badge variant={member.role === "member" ? "muted" : "default"}>
            {ROLE_LABEL[locale][member.role]}
          </Badge>
        </h1>
        {locale === "en" ? <KoreanHint>내 정보와 학습 기록</KoreanHint> : null}
      </div>
      <ProfileSettings
        locale={locale}
        showHostTools={isHostTeam}
        initial={{
          userId: member.userId,
          displayName: member.displayName,
          profileFruit:
            profile?.profileFruit && isProfileFruit(profile.profileFruit)
              ? profile.profileFruit
              : "peach",
          hasCustomPicture: Boolean(profile?.image),
          emailPrivate: profile?.emailPrivate ?? false,
          emailInvites: profile?.emailInvites ?? false,
          emailGroup: profile?.emailGroup ?? false,
          englishLevel,
        }}
      />
      <section className="mt-10 space-y-3" aria-labelledby="schedule-heading">
        <h2 id="schedule-heading" className="text-lg font-semibold">
          {locale === "ko" ? "모임 일정" : "Meetup schedule"}
        </h2>
        {locale === "en" ? <KoreanHint>달력에서 모임 날짜를 볼 수 있어요.</KoreanHint> : null}
        <ScheduleCalendar today={today} events={schedule} locale={locale} />
      </section>
      <div className="mt-8 flex flex-col gap-3">
        <Button asChild variant="secondary" className="w-full">
          <Link href="/me/members">{locale === "ko" ? "멤버" : "Members"}</Link>
        </Button>
        <SignOutButton className="w-full" />
      </div>
      <AccountLinks copy={COPY[locale]} locale={locale} />
      <AppNav />
    </main>
  );
}
