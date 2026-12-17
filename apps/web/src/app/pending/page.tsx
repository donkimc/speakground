import type { JoinAnswer } from "@fluentloop/core";
import { findMembershipForUser } from "@fluentloop/db";
import { KoreanHint } from "@fluentloop/ui";
import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const COPY = {
  pending: {
    title: "Waiting for the host",
    body: "The host will review your request. Check back after they approve you.",
    ko: "모임장이 가입 요청을 확인하고 승인하면 참여할 수 있어요.",
  },
  declined: {
    title: "Not approved",
    body: "The host did not approve this application. Ask the host if you think this is a mistake.",
    ko: "모임장이 가입을 승인하지 않았어요. 문의는 모임장에게 해 주세요.",
  },
  left: {
    title: "You left the group",
    body: "Contact the host to rejoin.",
    ko: "다시 참여하려면 모임장에게 문의하세요.",
  },
  banned: {
    title: "Membership removed",
    body: "The host removed you from this group.",
    ko: "모임장이 이 모임에서 내보냈어요.",
  },
} as const;

export default async function PendingPage() {
  const session = await getSession();
  if (!session?.user) redirect("/join");

  const membership = await findMembershipForUser(getDb(), session.user.id);
  if (!membership) redirect("/onboarding");
  if (membership.status === "active") redirect("/");

  const copy = COPY[membership.status as keyof typeof COPY] ?? COPY.pending;
  const answers = (membership.joinAnswers as JoinAnswer[] | null) ?? [];

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-12">
      <SiteHeader />
      <div className="space-y-2">
        <p className="text-sm font-medium text-primary">{membership.groupName}</p>
        <h1 className="text-2xl font-bold tracking-tight">{copy.title}</h1>
        <p className="text-muted-foreground">{copy.body}</p>
        <KoreanHint>{copy.ko}</KoreanHint>
      </div>
      {membership.status === "pending" && answers.length > 0 ? (
        <section className="mt-8 space-y-3">
          <h2 className="text-lg font-semibold">Your answers</h2>
          <dl className="space-y-3">
            {answers.map((answer) => (
              <div
                key={answer.questionId}
                className="space-y-1 rounded-lg border border-border bg-card px-4 py-3"
              >
                <dt className="text-sm text-muted-foreground">{answer.question}</dt>
                <dd className="whitespace-pre-wrap">{answer.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
    </main>
  );
}
