"use client";

import { cn } from "@fluentloop/ui";
import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";

export type RoundTab = {
  id: string;
  label: string;
  hasNew?: boolean;
  panel: ReactNode;
};

export function RoundTabs({
  tabs,
  label,
  newLabel = "new",
}: {
  tabs: readonly RoundTab[];
  label: string;
  newLabel?: string;
}) {
  const baseId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState(tabs[0]?.id ?? "");
  const active = tabs.find((tab) => tab.id === activeId) ?? tabs[0];

  useEffect(() => {
    const selected = listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!selected) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    selected.scrollIntoView({
      inline: "nearest",
      block: "nearest",
      behavior: reduce ? "auto" : "smooth",
    });
  }, [active?.id]);

  function move(delta: number) {
    if (tabs.length === 0) return;
    const index = Math.max(
      0,
      tabs.findIndex((tab) => tab.id === active?.id),
    );
    const next = tabs[(index + delta + tabs.length) % tabs.length];
    if (next) setActiveId(next.id);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      move(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      if (tabs[0]) setActiveId(tabs[0].id);
    } else if (event.key === "End") {
      event.preventDefault();
      const last = tabs[tabs.length - 1];
      if (last) setActiveId(last.id);
    }
  }

  if (!active) return null;

  return (
    <div className="space-y-4">
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        className="-mx-4 flex flex-nowrap gap-2 overflow-x-auto px-4"
        onKeyDown={onKeyDown}
      >
        {tabs.map((tab) => {
          const selected = tab.id === active.id;
          const hasNew = Boolean(tab.hasNew);
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`${baseId}-${tab.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-${tab.id}-panel`}
              tabIndex={selected ? 0 : -1}
              className={cn(
                "inline-flex min-h-11 shrink-0 items-center rounded-full px-3 text-sm font-bold whitespace-nowrap",
                "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                selected ? "bg-primary text-primary-foreground" : "bg-card text-accent-foreground",
                hasNew ? "border-[3px] border-accent-foreground" : "border-2 border-border",
              )}
              onClick={() => setActiveId(tab.id)}
            >
              {tab.label}
              {hasNew ? <span className="sr-only"> {newLabel}</span> : null}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`${baseId}-${active.id}-panel`}
        aria-labelledby={`${baseId}-${active.id}`}
      >
        {active.panel}
      </div>
    </div>
  );
}
