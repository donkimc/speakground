"use client";

import { formatLikeCount } from "@fluentloop/core";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Toggle a like on a post or a meetup. */
export function LikeButton({
  href,
  liked,
  likeCount,
}: {
  href: string;
  liked: boolean;
  likeCount: number;
}) {
  const router = useRouter();
  const [on, setOn] = useState(liked);
  const [count, setCount] = useState(likeCount);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(href, { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        liked?: boolean;
        likeCount?: number;
      };
      if (!response.ok || data.liked === undefined || data.likeCount === undefined) {
        setError(data.error ?? "Could not save the like.");
        return;
      }
      setOn(data.liked);
      setCount(data.likeCount);
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      <button
        type="button"
        aria-pressed={on}
        aria-label={on ? "Unlike" : "Like"}
        disabled={busy}
        onClick={() => void toggle()}
        className={
          on
            ? "inline-flex h-11 items-center gap-2 rounded-[14px] border-2 border-b-4 border-border bg-primary px-3 text-sm font-bold text-primary-foreground"
            : "inline-flex h-11 items-center gap-2 rounded-[14px] border-2 border-b-4 border-border bg-card px-3 text-sm font-bold text-accent-foreground"
        }
      >
        <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill={on ? "currentColor" : "none"}>
          <path
            d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
        {formatLikeCount(count)}
      </button>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
