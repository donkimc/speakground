"use client";

import { Button } from "@fluentloop/ui";
import Link from "next/link";
import { useRef, useState } from "react";

export type MeetupStudyCard = {
  id: string;
  title: string;
  topic: string;
  done: boolean;
};

export function MeetupStudyStrip({
  items,
  openLabel,
  doneLabel,
}: {
  items: MeetupStudyCard[];
  openLabel: string;
  doneLabel: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  function onScroll() {
    const node = scroller.current;
    if (!node || items.length === 0) return;
    const width = node.clientWidth;
    if (width <= 0) return;
    const next = Math.round(node.scrollLeft / width);
    setIndex(Math.min(items.length - 1, Math.max(0, next)));
  }

  if (items.length === 0) return null;

  return (
    <div className="space-y-2">
      <div
        ref={scroller}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth motion-reduce:scroll-auto"
      >
        {items.map((item) => (
          <article
            key={item.id}
            className="w-full shrink-0 snap-center rounded-lg border border-border bg-card px-4 py-4"
          >
            <p className="text-sm font-medium text-primary">{item.title}</p>
            <p className="mt-1 text-lg font-semibold">{item.topic || item.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {item.done ? doneLabel : openLabel}
            </p>
            <Button asChild className="mt-4 w-full">
              <Link href={`/events/${item.id}/study`}>{openLabel}</Link>
            </Button>
          </article>
        ))}
      </div>
      <p className="text-center text-sm font-medium text-muted-foreground" aria-live="polite">
        {index + 1} / {items.length}
      </p>
    </div>
  );
}
