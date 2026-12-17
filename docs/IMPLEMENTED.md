# SpeakGround — what is implemented (as of 2026-12-16)

Snapshot of the product on `main` after PR [#16](https://github.com/donkimc/speakground/pull/16) (email-code login) and [#17](https://github.com/donkimc/speakground/pull/17) (board comment sort). Use this with `docs/PLAN.md`, `docs/adr/`, and `CLAUDE.md` when rebuilding or briefing another agent.

Live product: https://speakground.club · Repo conventions: `CLAUDE.md`

---

## Product in one paragraph

SpeakGround is the meetup app for one adult Karrot English group (~50 people, mostly B1–B2). Members join with an emailed six-digit code, pick a nickname, and use host tools, events/RSVP, chat, board, QR attendance, a photo album, and a study pack per meetup. Personal study (placement, practice, notebook, progress) exists alongside the meetup features. There is no Kakao login and no invite-code gate at sign-up.

---

## Auth and joining (shipped)

| Step             | Behavior                                                                                              |
| ---------------- | ----------------------------------------------------------------------------------------------------- |
| First visit      | `/join` → enter email → Resend delivers a 6-digit OTP → verify → `/onboarding`                        |
| Returning member | `/join?intent=login` → same email + fresh OTP → home (or onboarding if consent missing)               |
| Onboarding       | Nickname + consent → create `group_members` row for the primary group                                 |
| Join mode        | Host chooses immediate join (`invite` mode name, no code) or host approval (`approval` → `/pending`)  |
| Session          | Better Auth httpOnly cookie; ~400-day expiry; renews while active (`updateAge` 1 day); logout revokes |
| OTP rules        | Length 6, expires in 300s, stored hashed, single-use; password-reset OTP paths disabled               |

**Stack:** `better-auth` + `emailOTP` plugin · `Resend` · env: `BETTER_AUTH_*`, `RESEND_API_KEY`, `EMAIL_FROM`

**Key files**

- `apps/web/src/lib/auth.ts` — server auth, OTP send, session lifetime
- `apps/web/src/lib/auth-client.ts` — client + `emailOTPClient`
- `apps/web/src/app/join/*` — email + code UI
- `apps/web/src/app/onboarding/*` + `apps/web/src/app/api/onboarding/route.ts`
- `apps/web/src/components/session-refresh.tsx` — keeps active sessions warm
- `apps/web/src/lib/auth.test.ts` — OTP reuse blocked + logout

**Removed / do not rebuild**

- Kakao OAuth and related helpers
- Invite-cookie gate and `POST /api/invite` (directory may be empty leftover)
- Magic-link / password login

**Leftovers (schema still present; UI no longer drives them)**

- `user.invite_code_used` and invite tables/CLI (`packages/db` invites) — optional for multi-group later
- `join_questions` table and host API field — host settings no longer edit questions; onboarding does not collect answers
- ADR 004 text still mentions invite-link gating; product behavior is email-code first (see below)

---

## Meetup app (ADR 004) — shipped

| Area                  | Status | Notes                                                                                                      |
| --------------------- | ------ | ---------------------------------------------------------------------------------------------------------- |
| Groups + roles        | Done   | `host` / `cohost` / `member`; `can()` in `packages/core`; `requireMember` / `memberOrRedirect`             |
| Host tools            | Done   | `/host` — members, applications, reports, group settings                                                   |
| Events + RSVP         | Done   | Waitlist; weekly/biweekly/monthly series (up to 6)                                                         |
| Chat                  | Done   | Group room + per-event room; SSE over Postgres `LISTEN/NOTIFY`                                             |
| Board                 | Done   | Notices (pinned), welcome, free talk, study; comments; reports; comments ordered by `createdAt`, then `id` |
| QR attendance         | Done   | Rotating signed codes; attendance history                                                                  |
| Study pack per meetup | Done   | Prompt `study-pack@1`; host publishes                                                                      |
| Photo album           | Done   | Private Railway bucket; EXIF stripped                                                                      |

**Ops still open before inviting the real group**

- Run migrations on production
- `pnpm --filter @fluentloop/db set-role --email … --role host`
- Set bucket credentials on the web service
- One real-phone test of chat, QR, and uploads

---

## Study / learning — partial

| Area                                                | Status                                                               |
| --------------------------------------------------- | -------------------------------------------------------------------- |
| Email-code signup, nickname, consent                | Done                                                                 |
| Placement test                                      | Done (listening via device voice; writing level is a first estimate) |
| Curriculum backbone                                 | Done (original grammar/topics; NGSL not vendored)                    |
| Nightly generate → QA → TTS → publish               | Not done (worker scaffold exists)                                    |
| Daily set + writing feedback + Korean toggle        | Partial / in progress in app routes                                  |
| Notebook + spaced review                            | Partial                                                              |
| Progress                                            | Partial                                                              |
| Feedback button                                     | Partial                                                              |
| Meetup-topic daily packs + shadowing + group streak | Later (Phase 2)                                                      |

Exact UI depth varies by route under `apps/web/src/app/{placement,practice,notebook,progress}`. Treat meetup features as the stronger, more complete surface today.

---

## Platform / engineering — shipped

- pnpm monorepo: `apps/web`, `apps/worker`, `packages/{core,ai,db,evals,ui}`
- TypeScript strict, Zod at boundaries, Vitest next to code, Playwright smoke
- CI: lint/typecheck/test/evals/build, Docker image build, secret scan, dependency audit
- Railway (Singapore): web + cron worker + Postgres + S3-compatible bucket — see `docs/adr/002-railway.md`
- Next.js **16.5.2** (patched past 16.4.x advisories); Zod current patched range
- TTS decision: Kokoro — `docs/adr/003-tts.md`
- Design: Tailwind + `packages/ui` tokens; English UI + `<KoreanHint>`; mobile-first

---

## Explicitly out of scope (do not add in a from-scratch MVP rebuild unless asked)

Native apps, payments, DMs, multi-tenant self-serve groups, web push, pronunciation scoring, server-side speech-to-text, Kakao login, invite-code-required signup.

---

## Cleanup left for later

1. Empty `apps/web/src/app/api/invite/` directory can be deleted.
2. Decide whether to keep invite/join-question schema for later or strip it in a cleanup PR.
