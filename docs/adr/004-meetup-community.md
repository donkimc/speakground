# ADR 004 — Become the group's meetup app, with a host and members

- Status: accepted
- Date: 2026-12-14

## Context

The test group runs on Karrot 모임 (당근 모임). Karrot gives the group a home, a board,
a schedule with RSVPs, a photo album, chat rooms, a host (모임장) and cohosts (운영진),
join questions with host approval, and QR attendance check-in. SpeakGround only
offered personal study, so members had to use both apps and the study never connected
to the meetup itself.

The plan (§2) said "Roles: none. Every user is a learner" and kept owner tasks in
CLI scripts. Running a meetup needs someone who approves members, creates events
and moderates chat, and those are phone tasks, not terminal tasks.

## Decision

SpeakGround becomes the group's meetup app, with study attached to each meetup.

- **Groups.** One group today (`groups.id = 'main'`), but every group-owned row has
  `group_id`, so more groups can be added without a rewrite (plan X4).
- **Roles.** `host`, `cohost`, `member` on `group_members`, plus a status
  (`pending`, `active`, `declined`, `left`, `banned`). The rules live in one pure
  function, `can(role, status, action)` in `packages/core/src/membership.ts`.
  Every API route goes through `requireMember(action)`; every page through
  `memberOrRedirect(action)`.
- **Joining.** Members verify email with a six-digit code (no Kakao, no invite
  code at signup). The host chooses whether new members become active right away
  or wait for approval (`joinMode`: immediate vs `approval`). Join-question UI is
  optional/later; membership still uses `can()` and host approval tools.
- **Host tools are in the app**, on role-gated pages (`/host`). There is still no
  separate admin app. The first host is set with
  `pnpm --filter @fluentloop/db set-role --email … --role host`.
- **Build order:** groups and roles → events and RSVP → chat (group room and
  one room per event, Server-Sent Events over Postgres `LISTEN/NOTIFY`) → board →
  QR attendance → a study pack per event → photo album.

## Consequences

- Roles add attack surface. Every query is scoped to the caller's group, and
  permission rules are unit-tested in core.
- Chat and photos are new personal data. The consent screen says display names are
  visible to the group; chat and photo retention is added to the privacy text when
  those features ship.
- Out of scope for now: paid events, DMs, web push, and people creating their own groups.
