/**
 * Group roles and permissions. Pure rules; the web app enforces them on every request.
 * host = 모임장, cohost = 운영진.
 */
export const ROLES = ["host", "cohost", "member"] as const;
export type Role = (typeof ROLES)[number];

export const MEMBER_STATUSES = ["pending", "active", "declined", "left", "banned"] as const;
export type MemberStatus = (typeof MEMBER_STATUSES)[number];

/** invite: the invite link is enough. approval: join questions, then a host approves. */
export const JOIN_MODES = ["invite", "approval"] as const;
export type JoinMode = (typeof JOIN_MODES)[number];

export const ACTIONS = [
  "group.view",
  "group.settings",
  "members.roles",
  "members.review",
  "members.remove",
  "study.use",
  "events.manage",
  "events.rsvp",
  "chat.use",
  "chat.moderate",
  "board.post",
  "board.moderate",
  "study.manage",
  "photos.upload",
  "photos.moderate",
  "agent.manage",
] as const;
export type Action = (typeof ACTIONS)[number];

const MINIMUM_ROLE: Record<Action, Role> = {
  "group.view": "member",
  "group.settings": "host",
  "members.roles": "host",
  "members.review": "cohost",
  "members.remove": "cohost",
  "study.use": "member",
  "events.manage": "cohost",
  "events.rsvp": "member",
  "chat.use": "member",
  "chat.moderate": "cohost",
  "board.post": "member",
  "board.moderate": "cohost",
  "study.manage": "cohost",
  "photos.upload": "member",
  "photos.moderate": "cohost",
  "agent.manage": "host",
};

const RANK: Record<Role, number> = { member: 0, cohost: 1, host: 2 };

export const JOIN_QUESTION_LIMIT = 5;
export const JOIN_ANSWER_MAX = 500;

/** Only active members have a role that counts. */
export function can(role: Role, status: MemberStatus, action: Action): boolean {
  if (status !== "active") return false;
  return RANK[role] >= RANK[MINIMUM_ROLE[action]];
}

/** Status of a new member after onboarding. */
export function initialStatus(joinMode: JoinMode): MemberStatus {
  return joinMode === "approval" ? "pending" : "active";
}

/**
 * Whether `actor` may remove or change `target`. Nobody changes themselves this way,
 * and cohosts can only act on plain members.
 */
export function canManage(
  actor: { userId: string; role: Role },
  target: { userId: string; role: Role },
): boolean {
  if (actor.userId === target.userId) return false;
  if (actor.role === "host") return true;
  return actor.role === "cohost" && target.role === "member";
}

export type JoinQuestion = { id: string; text: string; required: boolean };
export type JoinAnswer = { questionId: string; question: string; answer: string };

/**
 * Pair answers with the group's questions. Keeps a copy of the question text so the
 * application still reads correctly after the host edits the questions.
 */
export function collectJoinAnswers(
  questions: readonly JoinQuestion[],
  answers: Readonly<Record<string, string>>,
): { ok: true; answers: JoinAnswer[] } | { ok: false; error: string } {
  const collected: JoinAnswer[] = [];
  for (const question of questions) {
    const answer = (answers[question.id] ?? "").trim();
    if (question.required && !answer) {
      return { ok: false, error: "Answer every required question." };
    }
    if (answer.length > JOIN_ANSWER_MAX) {
      return { ok: false, error: `Keep each answer under ${JOIN_ANSWER_MAX} characters.` };
    }
    if (answer) collected.push({ questionId: question.id, question: question.text, answer });
  }
  return { ok: true, answers: collected };
}
