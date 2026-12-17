"use client";

import { Button, KoreanHint } from "@fluentloop/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";

/**
 * Back returns to the previous SpeakGround page. End leaves this activity
 * for a fixed place, such as the chat list or the events list.
 */
export function ActivityBar({
  fallbackHref,
  endHref,
  endLabel,
}: {
  fallbackHref: string;
  endHref: string;
  endLabel: string;
}) {
  const router = useRouter();

  function goBack() {
    const referrer = document.referrer;
    if (referrer.startsWith(window.location.origin) && window.history.length > 1) {
      router.back();
      return;
    }
    router.push(fallbackHref);
  }

  return (
    <div className="mb-6 space-y-2">
      <div className="flex gap-2">
        <Button type="button" variant="secondary" className="flex-1" onClick={goBack}>
          Back
        </Button>
        <Button asChild variant="secondary" className="flex-1">
          <Link href={endHref}>{endLabel}</Link>
        </Button>
      </div>
      <KoreanHint>이전 페이지로 돌아가거나, 여기서 끝낼 수 있어요.</KoreanHint>
    </div>
  );
}
