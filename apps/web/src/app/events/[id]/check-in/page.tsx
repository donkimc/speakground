import { KoreanHint } from "@fluentloop/ui";

import { ActivityBar } from "@/components/activity-bar";
import { checkInWithQr } from "@/lib/attendance";
import { memberOrRedirect } from "@/lib/member";

export const dynamic = "force-dynamic";

/** Opened by scanning the host's QR code. Checking in is the page load itself. */
export default async function CheckInPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const member = await memberOrRedirect("events.rsvp");
  const { id } = await params;
  const { t } = await searchParams;
  const result =
    typeof t === "string" && t.length > 0 && t.length < 64
      ? await checkInWithQr(member, id, t)
      : ({ ok: false, status: 400, error: "This link is missing its code. Scan again." } as const);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-12">
      {result.ok ? (
        <div className="space-y-2" role="status">
          <p className="text-sm font-medium text-primary">{result.title}</p>
          <h1 className="text-3xl font-bold tracking-tight">
            {result.already ? "Already checked in" : "You're checked in!"}
          </h1>
          <p className="text-muted-foreground">Enjoy the meetup, and speak English!</p>
          <KoreanHint>출석 완료! 오늘도 영어로 이야기해요.</KoreanHint>
        </div>
      ) : (
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">Check-in didn&apos;t work</h1>
          <p className="text-danger" role="alert">
            {result.error}
          </p>
          <KoreanHint>호스트 화면의 QR 코드를 다시 찍어 주세요.</KoreanHint>
        </div>
      )}
      <ActivityBar fallbackHref={`/events/${id}`} endHref={`/events/${id}`} endLabel="End" />
    </main>
  );
}
