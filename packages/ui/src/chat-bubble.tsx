import type { ReactNode } from "react";

import { cn } from "./cn";

/**
 * One chat message. Text is rendered as plain text (never HTML) and keeps line breaks.
 * `actions` sits under the bubble, e.g. delete or report buttons.
 */
export function ChatBubble({
  author,
  time,
  mine = false,
  deleted = false,
  children,
  actions,
}: {
  author: string;
  time: string;
  mine?: boolean;
  deleted?: boolean;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1", mine ? "items-end" : "items-start")}>
      <p className="text-xs text-muted-foreground">
        {mine ? null : <span className="font-medium text-foreground">{author} · </span>}
        <span>{time}</span>
      </p>
      <div
        className={cn(
          "max-w-[85%] rounded-xl px-3 py-2 text-sm break-words whitespace-pre-wrap",
          deleted
            ? "border border-border bg-transparent text-muted-foreground italic"
            : mine
              ? "bg-primary/20 text-primary-foreground backdrop-blur-xl reduced-transparency:bg-primary reduced-transparency:backdrop-filter-none"
              : "bg-muted/20 text-foreground backdrop-blur-xl reduced-transparency:bg-muted reduced-transparency:backdrop-filter-none",
        )}
      >
        {deleted ? "Message deleted" : children}
      </div>
      {actions}
    </div>
  );
}
