"use client";

import { Button } from "@fluentloop/ui";
import { useState } from "react";

export type HomeCarouselSlide = {
  id: string;
  src: string;
  alt: string;
};

const VISIBLE = 3;

/**
 * Three photos in a row. Previous and next move that row by one photo.
 * There is no autoplay.
 */
export function HomeCarousel({ slides }: { slides: readonly HomeCarouselSlide[] }) {
  const [index, setIndex] = useState(0);
  if (slides.length === 0) {
    return <p className="text-sm text-muted-foreground">No photos yet.</p>;
  }
  const visibleCount = Math.min(VISIBLE, slides.length);
  const maxStart = Math.max(0, slides.length - visibleCount);
  const start = Math.min(index, maxStart);
  const visible = slides.slice(start, start + visibleCount);

  return (
    <div className="space-y-3" role="region" aria-roledescription="carousel" aria-label="Photos">
      <ul
        className={
          visibleCount === 1
            ? "grid grid-cols-1 gap-2"
            : visibleCount === 2
              ? "grid grid-cols-2 gap-2"
              : "grid grid-cols-3 gap-2"
        }
      >
        {visible.map((slide) => (
          <li key={slide.id} className="overflow-hidden rounded-lg bg-muted">
            {/* Public files and auth-checked photo URLs. next/image cannot send the session. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={slide.src}
              alt={slide.alt}
              width={800}
              height={600}
              className="aspect-[4/3] w-full object-cover"
            />
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="shrink-0 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          onClick={() => setIndex((value) => Math.max(0, Math.min(value, maxStart) - 1))}
          disabled={start === 0}
          aria-label="Previous photo"
        >
          Previous
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="shrink-0 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          onClick={() => setIndex((value) => Math.min(maxStart, Math.min(value, maxStart) + 1))}
          disabled={start >= maxStart}
          aria-label="Next photo"
        >
          Next
        </Button>
      </div>
    </div>
  );
}
