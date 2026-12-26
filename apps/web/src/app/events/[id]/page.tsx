import { can, seatsOpen } from "@fluentloop/core";
import { Badge, Button, KoreanHint } from "@fluentloop/ui";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PhotoUploader } from "@/app/album/photo-uploader";
import { ChatRoom } from "@/app/chat/[roomId]/chat-room";
import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { EngagementBar } from "@/components/engagement-bar";
import { FruitIcon } from "@/components/fruit-icon";
import { PlaceMap } from "@/components/place-map";
import { RoundTabs } from "@/components/round-tabs";
import { loadAiTalk } from "@/lib/ai-talk";
import { eventRoomId, loadRoom } from "@/lib/chat";
import { currentLocale } from "@/lib/current-locale";
import { loadEventComments } from "@/lib/event-comments";
import { loadEventFiles } from "@/lib/event-files";
import { type EventPerson, loadEventDetail } from "@/lib/events";
import { memberOrRedirect } from "@/lib/member";
import { albumAvailable, loadPhotos } from "@/lib/photos";
import { resolvePlacePoint } from "@/lib/places";
import { studyLink } from "@/lib/study";

import { EventActions } from "./event-actions";
import { EventComments } from "./event-comments";
import { InviteMember } from "./invite-member";
import { MakeHost } from "./make-host";
import { RemovePerson } from "./remove-person";

export const dynamic = "force-dynamic";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const member = await memberOrRedirect();
  const { id } = await params;
  const event = await loadEventDetail(member, id, { recordVisit: true });
  if (!event) notFound();
  const albumReady = albumAvailable();
  const [chatRoom, study, place, talk, files, comments, locale, photos] = await Promise.all([
    eventRoomId(member, event.id).then((roomId) => (roomId ? loadRoom(member, roomId) : null)),
    studyLink(member, event.id),
    resolvePlacePoint(event.location, event.latitude, event.longitude),
    loadAiTalk(member, event.id),
    loadEventFiles(member, event.id),
    loadEventComments(member, event.id),
    currentLocale(),
    loadPhotos(member, event.id),
  ]);

  const seats =
    event.capacity === null
      ? `${event.going} going`
      : `${event.going} of ${event.capacity} seats taken`;
  const participants = event.goingPeople
    .filter((person) => person.attendance !== "audit")
    .sort((a, b) => hostRank(event, a.userId) - hostRank(event, b.userId));
  const auditors = event.goingPeople.filter((person) => person.attendance === "audit");
  const going = event.myStatus === "going";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar fallbackHref="/events" endHref="/events" endLabel="End" />
      <div className="mb-4 space-y-2">
        <p className="text-sm font-medium text-primary">{event.timeLabel}</p>
        <h1 className="text-2xl font-bold tracking-tight">{event.title}</h1>
        {event.cancelled ? <Badge variant="muted">Cancelled</Badge> : null}
        {event.visibility === "private" ? <Badge variant="muted">Private</Badge> : null}
      </div>
      <RoundTabs
        label="Meetup"
        tabs={[
          {
            id: "event",
            label: "Event",
            panel: (
              <div className="space-y-2">
                {event.topic ? (
                  <p>
                    Topic: <span className="font-medium">{event.topic}</span>
                  </p>
                ) : null}
                <EngagementBar
                  target="event"
                  likeHref={`/api/events/${event.id}/like`}
                  visitCount={event.visitCount}
                  likeCount={event.likeCount}
                  liked={event.liked}
                />
                {event.format === "online" && event.meetingUrl ? (
                  <p>
                    <a
                      href={event.meetingUrl}
                      className="font-medium text-primary"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Online meeting
                    </a>
                  </p>
                ) : null}
                {event.format === "in_person" && event.location ? (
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
                {event.description ? (
                  <p className="pt-2 whitespace-pre-wrap">{event.description}</p>
                ) : null}
                {event.form.handoutMd ? (
                  <div className="space-y-1 pt-3">
                    <Button asChild variant="secondary" className="w-full">
                      <Link href={`/events/${event.id}/outline`}>Topic outline</Link>
                    </Button>
                    <KoreanHint>주제 개요예요.</KoreanHint>
                  </div>
                ) : null}
                {files.length > 0 ? (
                  <ul className="space-y-1 pt-2">
                    {files.map((file) => (
                      <li key={file.id}>
                        <a
                          href={`/api/events/${event.id}/files/${file.id}`}
                          className="font-medium text-primary"
                        >
                          {file.name}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : null}

                <div className="pt-4">
                  <EventActions
                    eventId={event.id}
                    myStatus={event.myStatus}
                    myAttendance={event.myAttendance}
                    auditOpen={seatsOpen(event.auditCapacity)}
                    rsvpOpen={event.rsvpOpen}
                    cancelled={event.cancelled}
                    canManage={event.canManage}
                    hosting={event.hostId === member.userId}
                  />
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

                {event.canManage && event.visibility === "private" ? (
                  <InviteMember
                    eventId={event.id}
                    members={event.inviteChoices}
                    invited={event.invites}
                  />
                ) : null}

                <section className="mt-8 space-y-3" aria-labelledby="going-heading">
                  <h2 id="going-heading" className="text-lg font-semibold">
                    Going{" "}
                    <span className="text-sm font-normal text-muted-foreground">· {seats}</span>
                  </h2>
                  <KoreanHint>참석 예정</KoreanHint>
                  {participants.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No one yet. Be the first.</p>
                  ) : (
                    <ul className="flex flex-wrap gap-2">
                      {participants.map((person) => (
                        <PersonChip
                          key={person.userId}
                          person={person}
                          eventId={event.id}
                          host={event.hostIds.includes(person.userId)}
                          canAssign={event.isEventHost && !event.hostIds.includes(person.userId)}
                          canRemove={
                            event.canManage &&
                            person.userId !== member.userId &&
                            person.userId !== event.hostId
                          }
                        />
                      ))}
                    </ul>
                  )}
                </section>

                {auditors.length > 0 ? (
                  <section className="mt-6 space-y-3" aria-labelledby="audit-heading">
                    <h2 id="audit-heading" className="text-lg font-semibold">
                      Auditing{" "}
                      <span className="text-sm font-normal text-muted-foreground">
                        · {auditors.length}
                      </span>
                    </h2>
                    <KoreanHint>참석 자리 없이 공부하는 사람</KoreanHint>
                    <ul className="flex flex-wrap gap-2">
                      {auditors.map((person) => (
                        <PersonChip
                          key={person.userId}
                          person={person}
                          eventId={event.id}
                          canRemove={
                            event.canManage &&
                            person.userId !== member.userId &&
                            person.userId !== event.hostId
                          }
                        />
                      ))}
                    </ul>
                  </section>
                ) : null}

                {event.waitlist.length > 0 ? (
                  <section className="mt-6 space-y-3" aria-labelledby="waitlist-heading">
                    <h2 id="waitlist-heading" className="text-lg font-semibold">
                      Waitlist
                    </h2>
                    <ol className="flex flex-wrap gap-2">
                      {event.waitlist.map((person, index) => (
                        <PersonChip
                          key={person.userId}
                          person={person}
                          eventId={event.id}
                          canRemove={
                            event.canManage &&
                            person.userId !== member.userId &&
                            person.userId !== event.hostId
                          }
                          order={index + 1}
                        />
                      ))}
                    </ol>
                  </section>
                ) : null}
                <EventComments eventId={event.id} initial={comments} locale={locale} />
              </div>
            ),
          },
          {
            id: "study",
            label: "Study",
            panel: (
              <section className="space-y-3" aria-labelledby="study-heading">
                <h2 id="study-heading" className="text-lg font-semibold">
                  Study
                </h2>
                <KoreanHint>이 모임의 공부예요.</KoreanHint>
                {study ? (
                  <Button asChild className="w-full">
                    <Link href={`/events/${event.id}/study`}>
                      {study === "study" ? "Study for this meetup" : "Prepare the study pack"}
                    </Link>
                  </Button>
                ) : null}
                {talk ? (
                  <Button asChild variant="secondary" className="w-full">
                    <Link href={`/events/${event.id}/talk`}>Talk with AI</Link>
                  </Button>
                ) : null}
                {!study && !talk ? (
                  <p className="text-sm text-muted-foreground">
                    {going ? "The study pack is not ready yet." : "Join this meetup to study."}
                  </p>
                ) : null}
              </section>
            ),
          },
          {
            id: "chat",
            label: "Chat",
            panel: (
              <section className="flex flex-col gap-3" aria-labelledby="chat-heading">
                <h2 id="chat-heading" className="text-lg font-semibold">
                  Chat
                </h2>
                <KoreanHint>이 모임의 채팅이에요.</KoreanHint>
                {chatRoom ? (
                  <div className="flex h-[calc(100dvh-27.5rem)] min-h-64 flex-col">
                    <ChatRoom
                      roomId={chatRoom.access.id}
                      initialMessages={chatRoom.messages}
                      userId={member.userId}
                      canModerate={can(member.role, "active", "chat.moderate")}
                    />
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Join this meetup or the waitlist to use the event chat.
                  </p>
                )}
              </section>
            ),
          },
          {
            id: "photos",
            label: "Photos",
            panel: (
              <section className="space-y-3" aria-labelledby="photos-heading">
                <h2 id="photos-heading" className="text-lg font-semibold">
                  Photos
                </h2>
                <KoreanHint>이 모임의 사진이에요.</KoreanHint>
                {albumReady && going ? (
                  <PhotoUploader events={[]} defaultEventId={event.id} locked />
                ) : albumReady ? (
                  <div className="space-y-1">
                    <p className="text-sm text-muted-foreground">Join this meetup to add photos.</p>
                    <KoreanHint>이 모임에 참석해야 사진을 올릴 수 있어요.</KoreanHint>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    The photo album is not set up yet. Ask the host.
                  </p>
                )}
                {photos.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No photos yet.</p>
                ) : (
                  <ul className="grid grid-cols-3 gap-1">
                    {photos.map((photo) => (
                      <li key={photo.id}>
                        <Link
                          href={`/album/${photo.id}?event=${encodeURIComponent(event.id)}`}
                          className="block aspect-square overflow-hidden rounded-sm bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                          {/* Served by our auth-checked route; next/image can't forward the session. */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`/api/photos/${photo.id}?size=thumb`}
                            alt={photo.caption || `Photo from ${event.title}`}
                            loading="lazy"
                            className="size-full object-cover"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ),
          },
          {
            id: "review",
            label: "Conversation review",
            panel: (
              <section className="space-y-3" aria-labelledby="review-heading">
                <h2 id="review-heading" className="text-lg font-semibold">
                  Conversation review
                </h2>
                <Button asChild variant="secondary" className="w-full">
                  <Link href={`/events/${event.id}/conversation`}>Conversation review</Link>
                </Button>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Record with a phone or a conference speaker, then transcribe it in CLOVA Note,
                  Daglo, or Otter.
                </p>
                <KoreanHint>
                  휴대폰이나 회의용 스피커로 녹음한 뒤, 클로바노트, 다글로, 오터에서 글로 바꾸세요.
                </KoreanHint>
              </section>
            ),
          },
        ]}
      />
      <AppNav />
    </main>
  );
}

function hostRank(event: { hostId: string | null; hostIds: string[] }, userId: string) {
  if (userId === event.hostId) return 0;
  if (event.hostIds.includes(userId)) return 1;
  return 2;
}

function PersonChip({
  person,
  eventId,
  canRemove,
  canAssign = false,
  host = false,
  order,
}: {
  person: EventPerson;
  eventId: string;
  canRemove: boolean;
  canAssign?: boolean;
  host?: boolean;
  order?: number;
}) {
  const label = order ? `${order}. ${person.name}` : person.name;
  return (
    <li className="inline-flex items-center gap-2 rounded-full border border-border bg-card py-1 pr-3 pl-1">
      {person.picture === "custom" ? (
        // Custom pictures are served only to members of this group.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/profile/${person.userId}`}
          alt=""
          width={32}
          height={32}
          className="size-8 rounded-full object-cover"
        />
      ) : (
        <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted">
          <FruitIcon fruit={person.picture} className="size-8" />
        </span>
      )}
      <span className="text-sm font-medium">{label}</span>
      {host ? <Badge>Host</Badge> : null}
      {canAssign ? <MakeHost eventId={eventId} userId={person.userId} name={person.name} /> : null}
      {canRemove ? (
        <RemovePerson eventId={eventId} userId={person.userId} name={person.name} />
      ) : null}
    </li>
  );
}
