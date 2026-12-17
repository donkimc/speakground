import { can, formatEventTime, isProfileFruit, type Role } from "@fluentloop/core";
import { user } from "@fluentloop/db";
import { Badge, Button, KoreanHint } from "@fluentloop/ui";
import { eq } from "drizzle-orm";
import Link from "next/link";

import { AccountLinks } from "@/components/account-links";
import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { SignOutButton } from "@/components/sign-out-button";
import { myAttendance } from "@/lib/attendance";
import { COPY } from "@/lib/copy";
import { currentLocale } from "@/lib/current-locale";
import { getDb } from "@/lib/db";
import { readMemberLevel } from "@/lib/level";
import { memberOrRedirect } from "@/lib/member";

import { ProfileSettings } from "./profile-settings";

export const dynamic = "force-dynamic";

const ROLE_LABEL: Record<Role, string> = { host: "Host", cohost: "Cohost", member: "Member" };

export default async function MePage() {
  const member = await memberOrRedirect();
  const isHostTeam = can(member.role, "active", "members.review");
  const attended = await myAttendance(member);
  const locale = await currentLocale();
  const db = getDb();
  const [profile, englishLevel] = await Promise.all([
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
  ]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar fallbackHref="/" endHref="/" endLabel="End" />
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
            {ROLE_LABEL[member.role]}
          </Badge>
        </h1>
        <KoreanHint>내 정보와 학습 기록</KoreanHint>
      </div>
      <ProfileSettings
        locale={locale}
        initial={{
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
            <Link href="/host">Host tools</Link>
          </Button>
        ) : null}
        <Button asChild variant="secondary" className="w-full">
          <Link href="/practice">Today&apos;s practice</Link>
        </Button>
        <Button asChild variant="secondary" className="w-full">
          <Link href="/progress">Progress</Link>
        </Button>
        <Button asChild variant="secondary" className="w-full">
          <Link href="/notebook">Notebook</Link>
        </Button>
        <Button asChild variant="secondary" className="w-full">
          <Link href="/placement">Placement test</Link>
        </Button>
        <SignOutButton className="w-full" />
      </div>
      <section className="mt-10 space-y-3" aria-labelledby="attended-heading">
        <h2 id="attended-heading" className="text-lg font-semibold">
          Meetups attended: {attended.length}
        </h2>
        <KoreanHint>출석한 모임</KoreanHint>
        {attended.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Scan the host&apos;s QR code at your next meetup to check in.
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
