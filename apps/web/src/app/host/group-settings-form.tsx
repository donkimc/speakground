"use client";

import { type JoinMode } from "@fluentloop/core";
import { Button, Input, KoreanHint, Label, Textarea } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import type { GroupSettings } from "@/lib/host";

export function GroupSettingsForm({ initial }: { initial: GroupSettings }) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [intro, setIntro] = useState(initial.intro);
  const [joinMode, setJoinMode] = useState<JoinMode>(initial.joinMode);
  const [message, setMessage] = useState<{ kind: "error" | "saved"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);
    startTransition(async () => {
      try {
        const response = await fetch("/api/host/group", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            intro,
            joinMode,
            questions: initial.questions,
          }),
        });
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        if (!response.ok) {
          setMessage({ kind: "error", text: data.error ?? "Could not save the group settings." });
          return;
        }
        setMessage({ kind: "saved", text: "Saved." });
        router.refresh();
      } catch {
        setMessage({ kind: "error", text: "Could not reach the server." });
      }
    });
  }

  return (
    <form className="space-y-6" onSubmit={onSubmit} aria-labelledby="settings-heading">
      <h2 id="settings-heading" className="text-lg font-semibold">
        Group settings
      </h2>

      <div className="space-y-2">
        <Label htmlFor="group-name">Group name</Label>
        <Input
          id="group-name"
          required
          minLength={2}
          maxLength={60}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="group-intro">Introduction</Label>
        <Textarea
          id="group-intro"
          maxLength={1000}
          value={intro}
          onChange={(event) => setIntro(event.target.value)}
        />
      </div>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">How people join</legend>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="radio"
            name="join-mode"
            className="mt-1 size-4 accent-primary"
            checked={joinMode === "invite"}
            onChange={() => setJoinMode("invite")}
          />
          <span>
            Join immediately after email verification
            <KoreanHint>이메일 인증 후 바로 가입</KoreanHint>
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="radio"
            name="join-mode"
            className="mt-1 size-4 accent-primary"
            checked={joinMode === "approval"}
            onChange={() => setJoinMode("approval")}
          />
          <span>
            Require host approval after email verification
            <KoreanHint>이메일 인증 후 모임장 승인</KoreanHint>
          </span>
        </label>
      </fieldset>

      {message ? (
        <p
          className={message.kind === "error" ? "text-sm text-danger" : "text-sm text-success"}
          role={message.kind === "error" ? "alert" : "status"}
        >
          {message.text}
        </p>
      ) : null}

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Saving…" : "Save settings"}
      </Button>
    </form>
  );
}
