"use client";

import { Button, KoreanHint } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { HomeSlideView } from "@/lib/home-slides";

export function HomeSlideList({
  slides,
  unavailable,
}: {
  slides: HomeSlideView[];
  unavailable: boolean;
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function remove(slide: HomeSlideView) {
    if (!window.confirm("Remove this from the homepage? The album copy stays.")) return;
    setPendingId(slide.id);
    setError(null);
    try {
      const response = await fetch("/api/host/slides", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: slide.id }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not remove that photo.");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <section className="space-y-3" aria-labelledby="home-slides-heading">
      <h2 id="home-slides-heading" className="text-lg font-semibold">
        Homepage photos
      </h2>
      <p className="text-sm text-muted-foreground">
        These show on the main page, oldest first. A new meetup photo is added at the end. Remove
        one to take it off the carousel.
      </p>
      <KoreanHint>
        홈 화면에는 오래된 사진부터 보여요. 새로 올린 모임 사진은 맨 뒤에 붙어요.
      </KoreanHint>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {unavailable ? (
        <p className="text-sm text-muted-foreground">Homepage photos are not ready yet.</p>
      ) : slides.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No homepage photos. New meetup photos are added at the end.
        </p>
      ) : (
        <ol className="space-y-3">
          {slides.map((slide, index) => (
            <li key={slide.id} className="flex items-center gap-3">
              <span className="w-5 shrink-0 text-sm text-muted-foreground">{index + 1}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={slide.src}
                alt={slide.alt}
                width={64}
                height={64}
                className="size-16 shrink-0 rounded-md object-cover"
              />
              <p className="min-w-0 flex-1 text-sm">{slide.alt}</p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="shrink-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                disabled={pendingId === slide.id}
                onClick={() => void remove(slide)}
              >
                Remove
              </Button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
