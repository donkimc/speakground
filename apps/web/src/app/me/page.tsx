import { can, formatEventTime, isProfileFruit, koreaDay, type Role } from "@fluentloop/core";
import { user } from "@fluentloop/db";
import { Badge, Button, KoreanHint } from "@fluentloop/ui";
import { eq } from "drizzle-orm";
import Link from "next/link";

import { AccountLinks } from "@/components/account-links";
import { ActivityBar } from "@/components/activity-bar";
import { AndroidInstallButton } from "@/components/android-install-button";
import { AppNav } from "@/components/app-nav";
import { SignOutButton } from "@/components/sign-out-button";
import { myAttendance } from "@/lib/attendance";
import { COPY } from "@/lib/copy";
import { currentLocale } from "@/lib/current-locale";
import { getDb } from "@/lib/db";
import { loadScheduleEvents } from "@/lib/events";
import { INSTALL_COPY } from "@/lib/install-copy";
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
  const attended = await myAttendance(member);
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
      <div className="flex flex-col gap-3">
        {isHostTeam ? (
          <Button asChild className="w-full">
            <Link href="/host">{COPY[locale].hostTools}</Link>
          </Button>
        ) : null}
        <Button asChild variant="secondary" className="w-full">
          <Link href="/me/members">{locale === "ko" ? "멤버" : "Members"}</Link>
        </Button>
        <Button asChild variant="secondary" className="w-full">
          <Link href="/placement">{COPY[locale].placementTest}</Link>
        </Button>
        <SignOutButton className="w-full" />
      </div>
      <section className="mt-10 space-y-3" aria-labelledby="install-heading">
        <h2 id="install-heading" className="text-lg font-semibold">
          {INSTALL_COPY[locale].sectionTitle}
        </h2>
        <Link
          href="/install"
          className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline"
        >
          {INSTALL_COPY[locale].iphoneLink}
        </Link>
        <AndroidInstallButton
          label={INSTALL_COPY[locale].androidButton}
          ready={INSTALL_COPY[locale].androidReady}
          installed={INSTALL_COPY[locale].androidInstalled}
          fallback={INSTALL_COPY[locale].androidMeFallback}
          guideHref="/install#android"
        />
      </section>
      <section className="mt-10 space-y-3" aria-labelledby="schedule-heading">
        <h2 id="schedule-heading" className="text-lg font-semibold">
          {locale === "ko" ? "모임 일정" : "Meetup schedule"}
        </h2>
        {locale === "en" ? <KoreanHint>달력에서 모임 날짜를 볼 수 있어요.</KoreanHint> : null}
        <ScheduleCalendar today={today} events={schedule} locale={locale} />
      </section>
      <section className="mt-10 space-y-3" aria-labelledby="attended-heading">
        <h2 id="attended-heading" className="text-lg font-semibold">
          {locale === "ko"
            ? `출석한 모임: ${attended.length}`
            : `Meetups attended: ${attended.length}`}
        </h2>
        {locale === "en" ? <KoreanHint>출석한 모임</KoreanHint> : null}
        {attended.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {locale === "ko"
              ? "다음 모임에서 호스트의 QR 코드를 찍어 출석하세요."
              : "Scan the host's QR code at your next meetup to check in."}
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {attended.slice(0, 20).map((event) => (
              <li key={event.eventId}>
                <Link
                  href={`/events/${event.eventId}`}
                  className="block px-4 py-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
                >
                  <span className="block text-sm text-muted-foreground">
                    {formatEventTime(event.startsAt)}
                  </span>
                  <span className="block font-medium">{event.title}</span>
                  {event.topic ? (
                    <span className="block text-sm text-muted-foreground">{event.topic}</span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <AccountLinks copy={COPY[locale]} locale={locale} />
      <AppNav />
    </main>
  );
}
