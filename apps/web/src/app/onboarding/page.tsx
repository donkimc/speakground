import { findMemberInvite, findMembershipForUser } from "@fluentloop/db";
import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { COPY } from "@/lib/copy";
import { currentLocale } from "@/lib/current-locale";
import { getDb } from "@/lib/db";
import { groupForNewMember } from "@/lib/groups";
import { getSession } from "@/lib/session";

import { OnboardingForm } from "./onboarding-form";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const session = await getSession();
  if (!session?.user) {
    redirect("/join");
  }

  const membership = await findMembershipForUser(getDb(), session.user.id);
  if (membership) {
    redirect(membership.status === "active" ? "/" : "/pending");
  }

  const profile = session.user as { displayName?: string | null; inviteCodeUsed?: string | null };
  const joinForm = await groupForNewMember(profile.inviteCodeUsed ?? null);
  const invited = joinForm
    ? await findMemberInvite(getDb(), joinForm.id, session.user.email.toLowerCase())
    : null;
  const suggestedName =
    invited?.nickname || profile.displayName?.trim() || session.user.name?.trim() || "";
  const locale = await currentLocale();
  const copy = COPY[locale];

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-12">
      <SiteHeader />
      <OnboardingForm
        suggestedName={suggestedName}
        groupName={joinForm?.name ?? "SpeakGround"}
        copy={copy}
        locale={locale}
      />
    </main>
  );
}
