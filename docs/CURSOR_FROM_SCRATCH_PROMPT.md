# Cursor Desktop prompt — rebuild SpeakGround from scratch

Copy everything inside the fenced block below into a new Cursor Desktop chat (Agent mode) in an empty or fresh repo folder. Point the agent at this repo’s docs if you are rebuilding _inside_ the existing monorepo; if the folder is empty, paste the contents of `CLAUDE.md`, `docs/PLAN.md` §1–3 + §7–8, `docs/adr/004-meetup-community.md`, and `docs/IMPLEMENTED.md` as attachments or follow-up messages.

---

```text
You are implementing SpeakGround from scratch for a ~50-person adult Karrot English meetup (mostly B1–B2). Product name: SpeakGround. Domain: speakground.club.

## Mission
Build a meetup-first web app (Karrot 모임 alternative) with study attached to each meetup. Do not rebuild Kakao login, magic links, or invite-code-gated signup. Sign-in is email OTP only.

## Read first (if present in the workspace)
1. CLAUDE.md — commands, layout, code/UI/git rules
2. docs/IMPLEMENTED.md — what “done” looks like and known leftovers
3. docs/PLAN.md — product plan; prefer ADR 004 where roles conflict with older “no roles” text
4. docs/adr/001-stack.md, 002-railway.md, 003-tts.md, 004-meetup-community.md
5. apps/web/AGENTS.md — Next.js version quirks; read Next docs under node_modules when needed

If those files are missing, follow the requirements below and create equivalent ADRs as you decide.

## Non-negotiable product rules
- English UI; Korean only via a KoreanHint-style helper under the English it explains
- Mobile-first (360px), WCAG 2.2 AA, real buttons/links, labeled inputs, visible focus
- Adults only; collect minimum PII: email, display name, learning/meetup data; no voice uploads
- Every DB query scoped to signed-in user + their group; permissions via a pure can(role, status, action); API routes requireMember(action)
- One group today (e.g. groups.id = 'main'), but every group-owned row has group_id
- Roles: host | cohost | member; membership status: pending | active | declined | left | banned
- Business logic in packages/core as pure functions with unit tests; apps stay thin
- Zod at every boundary; no any without a why-comment
- LLM only through an LlmProvider abstraction; prompts versioned name@N.md (never edit released versions)
- Conventional Commits; never commit .env or secrets

## Auth (must match this behavior)
1. /join — enter email → send 6-digit OTP via Resend → verify → session cookie
2. /join?intent=login — same flow for returning members
3. After verify, if no consent/nickname yet → /onboarding (nickname + consent copy covering PIPA basics)
4. Create membership on the primary group; if joinMode is approval → pending page; else active → home
5. OTP: 6 digits, 5 minutes, hashed at rest, one-time use; disable password-reset OTP routes
6. Session: long-lived (~400 days), refresh while active; logout revokes session
7. Env: BETTER_AUTH_SECRET, BETTER_AUTH_URL, RESEND_API_KEY, EMAIL_FROM
8. Stack preference: better-auth + emailOTP plugin + Resend (same as current app)

Do NOT implement: Kakao OAuth, invite cookie gate, required invite codes at signup.

## Build order (ship in this sequence; stop for review after each major milestone)
### M0 — Foundations
- pnpm monorepo: apps/web (Next.js App Router), apps/worker (cron stub), packages/core, ai, db, evals, ui
- Strict TS, ESLint (simple-import-sort), Prettier, Vitest, Playwright smoke, CI
- Design tokens + base UI in packages/ui (semantic Tailwind classes)
- Dockerfiles for web and worker; /api/health
- Postgres via Drizzle; Railway-oriented env (see ADR 002 if present)

### M1 — Auth + group membership
- Email OTP join/login as specified
- Onboarding nickname + consent
- Primary group, roles, set-role CLI, host join mode (immediate vs approval)
- Host can approve/decline pending members
- Skip join-question editor UI unless you have time after M4 (schema optional)

### M2 — Events + RSVP
- Create/edit events; RSVP + waitlist; series (weekly/biweekly/monthly, cap ~6)

### M3 — Chat
- One group room + one room per event
- Real-time via SSE + Postgres LISTEN/NOTIFY (or document a deliberate alternative)

### M4 — Board
- Categories: notices (pinnable), welcome, free talk, study
- Posts, comments, reports
- Stable comment order: createdAt then id

### M5 — QR attendance
- Rotating signed check-in codes; attendance history for hosts

### M6 — Study pack per meetup
- Host generates/publishes a pack (words, idioms, discussion, quiz) via versioned prompt study-pack@1
- Member view on the event

### M7 — Photo album
- Private S3-compatible bucket; strip metadata; members can upload/view per group rules

### M8 — Study MVP (only after meetup core works)
- Placement test
- Curriculum backbone (do not vendor NGSL into the repo)
- Practice / notebook / progress / feedback as time allows
- Nightly generate→QA→TTS is explicitly later unless asked

## Out of scope for this rebuild
Native apps, payments, DMs, self-serve multi-group, web push, pronunciation scoring, server STT, Kakao login, invite-required signup.

## Quality bar before each PR
- pnpm check green
- New core logic has unit tests beside the code
- E2E smoke covers join → OTP path with a simulated mailbox or test double when possible
- No secrets in git; .env.example documents RESEND + Better Auth vars
- Prefer small PRs: one milestone per PR when practical

## How to work
1. Start with M0 scaffold and a short ADR list if docs are missing
2. Implement M1 fully and demonstrate the email OTP path
3. Continue M2→M7 in order
4. Ask before expanding scope or changing auth approach
5. Keep docs/IMPLEMENTED.md (or create it) updated as milestones land

Begin with M0: propose the monorepo layout and first commits, then implement.
```

---

## Shorter variant (auth-only reimplementation)

Use this if the meetup app already exists and you only want to re-apply email OTP on a clean branch:

```text
Replace SpeakGround sign-in with Better Auth email OTP only (Resend). Remove Kakao, magic links, and invite-cookie gating.

Flow: /join → email → 6-digit code (5 min, hashed, one-time) → /onboarding (nickname + consent) if needed → membership on primary group (active or pending from host joinMode). Returning users: /join?intent=login.

Session ~400 days with daily refresh while active; logout revokes. Disable password-reset OTP paths. Env: BETTER_AUTH_*, RESEND_API_KEY, EMAIL_FROM.

Follow CLAUDE.md and docs/IMPLEMENTED.md § Auth. Keep existing meetup features. Run pnpm check; add an auth test that proves OTP reuse fails and logout clears the session. Open a PR to main when green.
```
