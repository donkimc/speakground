"use client";

import { Button } from "@fluentloop/ui";
import Link from "next/link";
import { useState } from "react";

export type HomeCarouselSlide = {
  id: string;
  src: string;
  alt: string;
  href?: string;
};

/**
 * One photo at a time. Previous and next move by one photo.
 * There is no autoplay.
 */
export function HomeCarousel({
  slides,
  previousLabel = "Previous",
  nextLabel = "Next",
}: {
  slides: readonly HomeCarouselSlide[];
  previousLabel?: string;
  nextLabel?: string;
}) {
  const [index, setIndex] = useState(0);
  if (slides.length === 0) {
    return <p className="text-sm text-muted-foreground">No photos yet.</p>;
  }
  const current = Math.min(index, slides.length - 1);
  const slide = slides[current];
  if (!slide) {
    return <p className="text-sm text-muted-foreground">No photos yet.</p>;
  }

  const image = (
    // Public files and auth-checked photo URLs. next/image cannot send the session.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={slide.src}
      alt={slide.alt}
      width={800}
      height={600}
      className="aspect-[4/3] w-full object-cover"
    />
  );

  return (
    <div className="space-y-3" role="region" aria-roledescription="carousel" aria-label="Photos">
      <div className="overflow-hidden rounded-lg bg-muted">
        {slide.href ? (
          <Link
            href={slide.href}
            className="block focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {image}
          </Link>
        ) : (
          image
        )}
      </div>
      {slides.length > 1 ? (
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="shrink-0 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            onClick={() => setIndex((value) => Math.max(0, Math.min(value, slides.length - 1) - 1))}
            disabled={current === 0}
            aria-label="Previous photo"
          >
            {previousLabel}
          </Button>
          <p className="text-sm font-medium text-muted-foreground" aria-live="polite">
            {current + 1} / {slides.length}
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="shrink-0 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            onClick={() =>
              setIndex((value) =>
                Math.min(slides.length - 1, Math.min(value, slides.length - 1) + 1),
              )
            }
            disabled={current >= slides.length - 1}
            aria-label="Next photo"
          >
            {nextLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
