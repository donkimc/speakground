import { KoreanHint } from "@fluentloop/ui";
import { notFound } from "next/navigation";

import { ActivityBar } from "@/components/activity-bar";
import { loadAttendance } from "@/lib/attendance";
import { memberOrRedirect } from "@/lib/member";

import { AttendanceList } from "./attendance-list";
import { LiveQr } from "./live-qr";

export const dynamic = "force-dynamic";

export default async function EventQrPage({ params }: { params: Promise<{ id: string }> }) {
  const member = await memberOrRedirect("events.manage");
  const { id } = await params;
  const attendance = await loadAttendance(member, id);
  if (!attendance) notFound();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-12">
      <ActivityBar
        fallbackHref={`/events/${id}`}
        endHref={`/events/${id}`}
        endLabel="End check-in"
      />
      <h1 className="text-2xl font-bold tracking-tight">Check-in</h1>
      <p className="text-muted-foreground">{attendance.title}</p>
      <p className="mt-2 text-sm text-muted-foreground">
        Members scan this code with their phone camera. It changes every minute.
      </p>
      <KoreanHint>
        멤버가 휴대폰 카메라로 이 코드를 찍으면 출석돼요. 코드는 1분마다 바뀌어요.
      </KoreanHint>
      <LiveQr eventId={id} />
      <AttendanceList eventId={id} rows={attendance.rows} />
    </main>
  );
}
