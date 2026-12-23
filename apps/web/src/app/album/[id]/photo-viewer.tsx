"use client";

import { Button } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { type ReactNode, useRef } from "react";

export function PhotoViewer({
  photoId,
  alt,
  width,
  height,
  previousHref,
  nextHref,
  children,
}: {
  photoId: string;
  alt: string;
  width: number;
  height: number;
  previousHref: string | null;
  nextHref: string | null;
  children?: ReactNode;
}) {
  const router = useRouter();
  const startX = useRef<number | null>(null);

  function go(href: string | null) {
    if (href) router.push(href);
  }

  return (
    <div className="space-y-3">
      <div
        className="touch-pan-y"
        onTouchStart={(event) => {
          startX.current = event.changedTouches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          const start = startX.current;
          const end = event.changedTouches[0]?.clientX;
          startX.current = null;
          if (start == null || end == null) return;
          const delta = end - start;
          if (delta <= -40) go(nextHref);
          if (delta >= 40) go(previousHref);
        }}
      >
        {/* Served by our auth-checked route; next/image can't forward the session. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/api/photos/${photoId}`}
          alt={alt}
          width={width}
          height={height}
          className="h-auto w-full rounded-lg bg-muted"
        />
      </div>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="secondary"
          className="flex-1"
          disabled={!previousHref}
          onClick={() => go(previousHref)}
        >
          Previous
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="flex-1"
          disabled={!nextHref}
          onClick={() => go(nextHref)}
        >
          Next
        </Button>
      </div>
      <Button asChild className="w-full">
        <a href={`/api/photos/${photoId}?download=1`} download={`speakground-${photoId}.jpg`}>
          Download
        </a>
      </Button>
      {children}
    </div>
  );
}
