"use client";

import { type Role, ROLES } from "@fluentloop/core";
import { Badge, Button, KoreanHint, Label } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { Application, MemberSummary } from "@/lib/host";

const ROLE_LABEL: Record<Role, string> = { host: "Host", cohost: "Cohost", member: "Member" };

/** Shown next to the role menu. Matches `can()` — do not add powers here. */
const ROLE_PRIVILEGE: Record<Role, { en: string; ko: string }> = {
  host: {
    en: "Edits the group, assigns hosts and cohosts, and can do everything a cohost can.",
    ko: "모임 설정을 바꾸고, 모임장과 운영진을 정할 수 있어요. 운영진이 할 수 있는 일도 모두 할 수 있어요.",
  },
  cohost: {
    en: "Creates meetups, reviews who joins, removes members, and moderates chat, the board, photos, and study packs.",
    ko: "모임을 만들고, 가입 신청을 검토하고, 멤버를 내보낼 수 있어요. 채팅, 게시판, 사진, 학습 자료를 관리해요.",
  },
  member: {
    en: "Joins meetups, chats, posts, and studies. Cannot manage the group.",
    ko: "모임에 참석하고, 채팅하고, 글을 올리고, 공부해요. 모임을 관리할 수는 없어요.",
  },
};

function RolePrivileges() {
  return (
    <div
      id="role-privileges"
      className="space-y-3 rounded-lg border border-border bg-card px-4 py-3"
    >
      <div className="space-y-1">
        <h3 className="text-sm font-medium">Assign a host or cohost</h3>
        <p className="text-sm text-muted-foreground">
          Choose a role for someone else. You can&apos;t change your own role.
        </p>
        <KoreanHint>다른 사람의 역할을 고르세요. 본인 역할은 바꿀 수 없어요.</KoreanHint>
      </div>
      <dl className="space-y-3">
        {ROLES.map((role) => (
          <div key={role} className="space-y-1">
            <dt className="text-sm font-medium">{ROLE_LABEL[role]}</dt>
            <dd className="space-y-1">
              <p className="text-sm text-muted-foreground">{ROLE_PRIVILEGE[role].en}</p>
              <KoreanHint>{ROLE_PRIVILEGE[role].ko}</KoreanHint>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

async function post(url: string, body: unknown): Promise<string | null> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) return null;
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    return data.error ?? "Could not save the change.";
  } catch {
    return "Could not reach the server.";
  }
}

export function HostTools({
  applications,
  members,
  canChangeRoles,
}: {
  applications: Application[];
  members: MemberSummary[];
  canChangeRoles: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");

  async function run(userId: string, url: string, body: unknown) {
    setPendingId(userId);
    setError(null);
    const failure = await post(url, body);
    setPendingId(null);
    if (failure) {
      setError(failure);
      return false;
    }
    router.refresh();
    return true;
  }

  return (
    <div className="space-y-10">
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <section className="space-y-3" aria-labelledby="invite-heading">
        <h2 id="invite-heading" className="text-lg font-semibold">
          Invite
        </h2>
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void run("invite", "/api/host/invites", {
              email: inviteEmail,
              nickname: inviteName,
            }).then((saved) => {
              if (!saved) return;
              setInviteEmail("");
              setInviteName("");
            });
          }}
        >
          <div className="space-y-1">
            <Label htmlFor="invite-email">Email</Label>
            <input
              id="invite-email"
              type="email"
              required
              value={inviteEmail}
              onChange={(event) => setInviteEmail(event.target.value)}
              className="flex h-11 w-full rounded-lg border border-border bg-card px-3"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="invite-name">Nickname</Label>
            <input
              id="invite-name"
              required
              minLength={2}
              maxLength={40}
              value={inviteName}
              onChange={(event) => setInviteName(event.target.value)}
              className="flex h-11 w-full rounded-lg border border-border bg-card px-3"
            />
          </div>
          <Button type="submit" disabled={pendingId === "invite"}>
            Save invite
          </Button>
        </form>
      </section>

      <section className="space-y-3" aria-labelledby="applications-heading">
        <h2 id="applications-heading" className="text-lg font-semibold">
          Applications <Badge variant="muted">{applications.length}</Badge>
        </h2>
        {applications.length === 0 ? (
          <p className="text-sm text-muted-foreground">No one is waiting.</p>
        ) : (
          <ul className="space-y-3">
            {applications.map((application) => (
              <li
                key={application.userId}
                className="space-y-3 rounded-lg border border-border bg-card px-4 py-3"
              >
                <p className="font-medium">{application.name}</p>
                {application.answers.length > 0 ? (
                  <dl className="space-y-2">
                    {application.answers.map((answer) => (
                      <div key={answer.questionId} className="space-y-0.5">
                        <dt className="text-sm text-muted-foreground">{answer.question}</dt>
                        <dd className="text-sm whitespace-pre-wrap">{answer.answer}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    className="flex-1"
                    disabled={pendingId === application.userId}
                    onClick={() =>
                      void run(application.userId, "/api/host/applications", {
                        userId: application.userId,
                        decision: "decline",
                      })
                    }
                  >
                    Decline
                  </Button>
                  <Button
                    type="button"
                    className="flex-1"
                    disabled={pendingId === application.userId}
                    onClick={() =>
                      void run(application.userId, "/api/host/applications", {
                        userId: application.userId,
                        decision: "approve",
                      })
                    }
                  >
                    Approve
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="members-heading">
        <h2 id="members-heading" className="text-lg font-semibold">
          Members <Badge variant="muted">{members.length}</Badge>
        </h2>
        {canChangeRoles ? <RolePrivileges /> : null}
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {members.map((member) => (
            <li key={member.userId} className="space-y-3 px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <p className="font-medium">{member.name}</p>
                <Badge variant={member.role === "member" ? "muted" : "default"}>
                  {ROLE_LABEL[member.role]}
                </Badge>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={pendingId === member.userId}
                onClick={() =>
                  void run(member.userId, "/api/host/qr", {
                    userId: member.userId,
                    authorized: !member.qrAuthorized,
                  })
                }
              >
                {member.qrAuthorized ? "QR check-in on" : "Allow QR check-in"}
              </Button>
              {member.manageable ? (
                <div className="flex items-end gap-2">
                  {canChangeRoles ? (
                    <div className="flex-1 space-y-1">
                      <Label htmlFor={`role-${member.userId}`}>Assign role</Label>
                      <select
                        id={`role-${member.userId}`}
                        aria-describedby="role-privileges"
                        className="flex h-11 w-full rounded-lg border border-border bg-card px-3 text-base focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        value={member.role}
                        disabled={pendingId === member.userId}
                        onChange={(event) =>
                          void run(member.userId, "/api/host/members", {
                            userId: member.userId,
                            role: event.target.value,
                          })
                        }
                      >
                        {ROLES.map((role) => (
                          <option key={role} value={role}>
                            {ROLE_LABEL[role]}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-danger"
                    disabled={pendingId === member.userId}
                    onClick={() => {
                      if (!window.confirm(`Remove ${member.name} from the group?`)) return;
                      void run(member.userId, "/api/host/members", {
                        userId: member.userId,
                        remove: true,
                      });
                    }}
                  >
                    Remove from site
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
