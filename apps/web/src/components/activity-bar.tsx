"use client";

import { KoreanHint } from "@fluentloop/ui";
import Link from "next/link";

import { BackArrow } from "@/components/back-arrow";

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
  return (
    <div className="mb-6 space-y-2">
      <div className="flex items-center justify-between">
        <BackArrow fallbackHref={fallbackHref} />
        <Link
          href={endHref}
          aria-label={endLabel}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6 6 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </Link>
      </div>
      <KoreanHint>이전 페이지로 돌아가거나, 여기서 끝낼 수 있어요.</KoreanHint>
    </div>
  );
}
