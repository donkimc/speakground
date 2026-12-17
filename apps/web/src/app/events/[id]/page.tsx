import { Badge, Button, KoreanHint } from "@fluentloop/ui";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { PlaceMap } from "@/components/place-map";
import { eventRoomId } from "@/lib/chat";
import { loadEventDetail } from "@/lib/events";
import { memberOrRedirect } from "@/lib/member";
import { resolvePlacePoint } from "@/lib/places";
import { studyLink } from "@/lib/study";

import { EventActions } from "./event-actions";
import { RemovePerson } from "./remove-person";

export const dynamic = "force-dynamic";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const member = await memberOrRedirect();
  const { id } = await params;
  const event = await loadEventDetail(member, id);
  if (!event) notFound();
  const [chatRoomId, study, place] = await Promise.all([
    eventRoomId(member, event.id),
    studyLink(member, event.id),
    resolvePlacePoint(event.location, event.latitude, event.longitude),
  ]);

  const seats =
    event.capacity === null
      ? `${event.going} going`
      : `${event.going} of ${event.capacity} seats taken`;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col pt-12 pb-28">
      <ActivityBar fallbackHref="/events" endHref="/events" endLabel="End" />
      <div className="space-y-2">
        <p className="text-sm font-medium text-primary">{event.timeLabel}</p>
        <h1 className="text-2xl font-bold tracking-tight">{event.title}</h1>
        {event.cancelled ? <Badge variant="muted">Cancelled</Badge> : null}
        {event.topic ? (
          <p>
            Topic: <span className="font-medium">{event.topic}</span>
          </p>
        ) : null}
        {event.location ? (
          <div className="space-y-2">
            <p className="text-muted-foreground">{event.location}</p>
            {place.point ? (
              <PlaceMap
                latitude={place.point.latitude}
                longitude={place.point.longitude}
                label={event.location}
              />
            ) : place.note ? (
              <p className="text-sm text-muted-foreground" role="status">
                {place.note}
              </p>
            ) : null}
          </div>
        ) : null}
        {event.description ? <p className="pt-2 whitespace-pre-wrap">{event.description}</p> : null}
      </div>

      <div className="mt-6">
        <EventActions
          eventId={event.id}
          myStatus={event.myStatus}
          rsvpOpen={event.rsvpOpen}
          cancelled={event.cancelled}
          canManage={event.canManage}
        />
      </div>

      {study ? (
        <Button asChild className="mt-3 w-full">
          <Link href={`/events/${event.id}/study`}>
            {study === "study" ? "Study for this meetup" : "Prepare the study pack"}
          </Link>
        </Button>
      ) : null}

      {chatRoomId ? (
        <Button asChild variant="secondary" className="mt-3 w-full">
          <Link href={`/chat/${chatRoomId}`}>Event chat</Link>
        </Button>
      ) : null}

      <Button asChild variant="secondary" className="mt-3 w-full">
        <Link href={`/album?event=${event.id}`}>Photos</Link>
      </Button>

      <div className="mt-3 space-y-2">
        <Button asChild variant="secondary" className="w-full">
          <Link href={`/events/${event.id}/conversation`}>Conversation review</Link>
        </Button>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Record with a phone or a conference speaker, then transcribe it in CLOVA Note, Daglo, or
          Otter.
        </p>
        <KoreanHint>
          휴대폰이나 회의용 스피커로 녹음한 뒤, 클로바노트, 다글로, 오터에서 글로 바꾸세요.
        </KoreanHint>
      </div>

      {event.canManage ? (
        <>
          <Button asChild variant="secondary" className="mt-3 w-full">
            <Link href={`/events/${event.id}/qr`}>Check-in QR &amp; attendance</Link>
          </Button>
          <Button asChild variant="secondary" className="mt-3 w-full">
            <Link href={`/events/${event.id}/edit`}>Edit event</Link>
          </Button>
        </>
      ) : null}

      <section className="mt-8 space-y-3" aria-labelledby="going-heading">
        <h2 id="going-heading" className="text-lg font-semibold">
          Going <span className="text-sm font-normal text-muted-foreground">· {seats}</span>
        </h2>
        <KoreanHint>참석 예정</KoreanHint>
        {event.goingPeople.length === 0 ? (
          <p className="text-sm text-muted-foreground">No one yet. Be the first.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {event.goingPeople.map((person) => (
              <li key={person.userId} className="inline-flex items-center gap-1">
                <Badge>{person.name}</Badge>
                {event.canManage && person.userId !== member.userId ? (
                  <RemovePerson eventId={event.id} userId={person.userId} name={person.name} />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {event.waitlist.length > 0 ? (
        <section className="mt-6 space-y-3" aria-labelledby="waitlist-heading">
          <h2 id="waitlist-heading" className="text-lg font-semibold">
            Waitlist
          </h2>
          <ol className="flex flex-wrap gap-2">
            {event.waitlist.map((person, index) => (
              <li key={person.userId} className="inline-flex items-center gap-1">
                <Badge variant="muted">
                  {index + 1}. {person.name}
                </Badge>
                {event.canManage && person.userId !== member.userId ? (
                  <RemovePerson eventId={event.id} userId={person.userId} name={person.name} />
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}
      <AppNav />
    </main>
  );
}
