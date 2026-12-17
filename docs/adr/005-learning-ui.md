# ADR 005 — Duolingo-like learning UI

- Status: accepted
- Date: 2026-12-16

## Context

The shipped UI is a calm teal, shadcn-style system (`packages/ui/src/styles.css`: small radius, flat buttons, hairline borders). That fits a settings screen. It does not feel like a short daily practice, which is how members will open the app on a phone.

The group is about 50 adults, mostly B1–B2. They already know Duolingo's lesson screen: one task, a thick progress bar, a big bottom button, and an immediate correct or incorrect panel. SpeakGround should feel that familiar on study screens. Meetup screens (events, board, chat, album, host tools) need the same family of controls without turning into a lesson.

Duolingo's brand, owl, illustrations, and exact green are not ours to copy. Its brand green with white label text also fails WCAG contrast for normal-size text.

## Decision

SpeakGround uses a learning UI inspired by Duolingo's lesson flow. The rules live in `docs/PLAN.md` §6.3.

- **Tokens first.** Color, radius, depth, and type are CSS variables in `packages/ui/src/styles.css`. Components use semantic classes. Pages do not invent colors.
- **Chunky controls.** Pill buttons, full width on a phone, bold label, at least 48px tall, with a darker bottom edge. A press shifts the control down. Motion is a short CSS transform and is skipped when `prefers-reduced-motion` is set. The brand color is blue, not green.
- **Logo, type, and pictures.** A small SpeakGround mark (speech bubble on a ground line) appears on join and in the header. The font is IBM Plex Sans KR (SIL Open Font License) so English and Korean share one family. A few line icons mark date, handout, and chat. Each member has a profile picture. Correct feedback uses a light blue panel. A mistake stays on a warm panel.
- **Lesson layout** on join, onboarding, placement, daily practice, the study-pack quiz, and progress: progress at the top, one task in the middle, one primary button at the bottom. A mistake shows the correction in English. Korean stays in `<KoreanHint>` under that English.
- **Study path.** The study home may show a vertical path of nodes (done, next, later). Events, board, chat, album, and host tools use the same tokens in a denser layout and do not show a path.
- **Contrast.** WCAG 2.2 AA. Body text and button labels meet 4.5:1. If white on the blue fails, darken the blue.
- **Not included.** No owl or other Duolingo asset. No hearts that block practice. No lingots, leagues, or a paywall. No mascot that replaces English UI copy.

On a from-scratch rebuild, these tokens are part of foundations, before feature screens. On the existing app, change `packages/ui` first, then learner screens, then meetup screens, as its own change.

## Consequences

- The calm-teal palette in the current stylesheet is superseded for new UI work.
- A reskin touches every screen that uses `Button`, cards, and the bottom nav. Feature work should not mix with that pass.
- Playful color is easy to get wrong on text. Check contrast when the tokens change, including the Korean helper color.
