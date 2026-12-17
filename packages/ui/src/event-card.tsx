import type { ReactNode } from "react";

import { Badge } from "./badge";
import { cn } from "./cn";

/** One meetup in a list. Wrap it in a link to make it open the event. */
export function EventCard({
  title,
  when,
  place,
  topic,
  cancelled = false,
  footer,
  image,
  className,
}: {
  title: string;
  when: string;
  place?: string;
  topic?: string;
  cancelled?: boolean;
  footer?: ReactNode;
  /** Shown across the top of the card when the meetup has a photo. */
  image?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border border-border bg-card",
        cancelled && "opacity-70",
        className,
      )}
    >
      {image ? <div className="h-36 w-full overflow-hidden bg-muted">{image}</div> : null}
      <div className="space-y-1 px-4 py-3">
        <p className="text-sm font-medium text-primary">{when}</p>
        <p className={cn("font-semibold", cancelled && "line-through")}>{title}</p>
        {topic ? <p className="text-sm">Topic: {topic}</p> : null}
        {place ? <p className="text-sm text-muted-foreground">{place}</p> : null}
        {cancelled || footer ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {cancelled ? <Badge variant="muted">Cancelled</Badge> : null}
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
