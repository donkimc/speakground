import { formatLikeCount, formatVisitCount } from "@fluentloop/core";
import { Badge, EventCard } from "@fluentloop/ui";
import Link from "next/link";

import type { EventSummary } from "@/lib/events";

const MY_STATUS = { going: "You're going", waitlist: "On the waitlist" } as const;

/** An event in a list, linking to its page. */
export function EventSummaryCard({ event }: { event: EventSummary }) {
  const seats =
    event.capacity === null ? `${event.going} going` : `${event.going}/${event.capacity}`;
  return (
    <Link
      href={`/events/${event.id}`}
      className="block rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <EventCard
        title={event.title}
        when={event.timeLabel}
        place={event.location}
        topic={event.topic}
        cancelled={event.cancelled}
        image={
          event.photoId ? (
            // Served by the auth-checked photo route. next/image cannot send the session.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/photos/${event.photoId}?size=thumb`}
              alt=""
              className="size-full object-cover"
            />
          ) : null
        }
        footer={
          <>
            <Badge variant="muted">{seats}</Badge>
            {event.visibility === "private" ? <Badge variant="muted">Private</Badge> : null}
            {event.myStatus === "going" || event.myStatus === "waitlist" ? (
              <Badge variant={event.myStatus === "going" ? "primary" : "default"}>
                {MY_STATUS[event.myStatus]}
              </Badge>
            ) : null}
            <Badge variant="muted">{formatVisitCount(event.visitCount, "event")}</Badge>
            <Badge variant="muted">{formatLikeCount(event.likeCount)}</Badge>
          </>
        }
      />
    </Link>
  );
}
