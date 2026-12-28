"use client";

import { AGENT_EXPIRY_DAYS, AGENT_TOKEN_NAME_MAX, type AgentScope } from "@fluentloop/core";
import { Badge, Button, Input, KoreanHint, Label, Select } from "@fluentloop/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { AgentConnectionsView, AgentTokenItem } from "@/lib/agent-tokens";

const SCOPE_LABEL: Record<string, string> = {
  host: "Host work",
  practice: "Daily practice",
};

const TOOL_LABEL: Record<string, string> = {
  create_event: "Created an event",
  update_event: "Updated an event",
  save_handout: "Saved a handout",
  prepare_pdf_upload: "Created a PDF upload link",
  prepare_photo_upload: "Created a photo upload link",
  upload_pdf: "Uploaded a PDF",
  upload_photo: "Uploaded a photo",
  update_photo_caption: "Updated a photo caption",
  create_post: "Published a post",
  send_message: "Sent a message",
  publish_study_pack: "Published a study pack",
  publish_daily_practice: "Published daily practice",
};

export function AgentConnections({ view }: { view: AgentConnectionsView }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [scope, setScope] = useState<AgentScope>("host");
  const [expiresInDays, setExpiresInDays] = useState<number>(90);
  const [created, setCreated] = useState<{ id: string; token: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onCreate(event: React.FormEvent) {
    event.preventDefault();
    setPending("create");
    setError(null);
    setCreated(null);
    setCopied(false);
    try {
      const response = await fetch("/api/host/agent-tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, scope, expiresInDays }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        id?: string;
        token?: string;
        error?: string;
      };
      if (!response.ok || !data.id || !data.token) {
        setError(data.error ?? "Could not create the connection.");
        return;
      }
      setCreated({ id: data.id, token: data.token });
      setName("");
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setPending(null);
    }
  }

  async function copy() {
    if (!created) return;
    const field = document.getElementById("agent-token");
    if (field instanceof HTMLInputElement) field.select();
    try {
      await navigator.clipboard.writeText(created.token);
      setCopied(true);
    } catch {
      setError("Could not copy. Select the token and copy it yourself.");
    }
  }

  async function revoke(token: AgentTokenItem, permanent = false) {
    setConfirming(null);
    setPending(token.id);
    setError(null);
    try {
      const response = await fetch(
        `/api/host/agent-tokens/${token.id}${permanent ? "?permanent=true" : ""}`,
        { method: "DELETE" },
      );
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(
          data.error ??
            (permanent ? "Could not delete the connection." : "Could not revoke the connection."),
        );
        return;
      }
      if (created?.id === token.id) setCreated(null);
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setPending(null);
    }
  }

  return (
    <section className="space-y-4" aria-labelledby="agent-heading">
      <div className="space-y-1">
        <h2 id="agent-heading" className="text-lg font-semibold">
          AI connections
        </h2>
        <p className="text-sm text-muted-foreground">
          Let an AI agent such as OpenClaw publish on SpeakGround under your name.
        </p>
        <KoreanHint>AI 에이전트가 내 이름으로 게시할 수 있도록 연결하세요.</KoreanHint>
        <p className="text-sm break-all text-muted-foreground">
          MCP address: <span className="font-medium text-foreground">{view.endpoint}</span>
        </p>
      </div>

      <form className="space-y-4" onSubmit={(event) => void onCreate(event)}>
        <div className="space-y-2">
          <Label htmlFor="agent-name">Connection name</Label>
          <Input
            id="agent-name"
            required
            maxLength={AGENT_TOKEN_NAME_MAX}
            placeholder="OpenClaw"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="agent-scope">Access</Label>
          <Select
            id="agent-scope"
            value={scope}
            aria-describedby="agent-scope-help"
            onChange={(event) => setScope(event.target.value as AgentScope)}
          >
            <option value="host">Host work</option>
            {view.canUsePractice ? <option value="practice">Daily practice</option> : null}
          </Select>
          <p id="agent-scope-help" className="text-sm text-muted-foreground">
            {scope === "host"
              ? "Events, handouts, PDF files, photos, board posts, group and event chat, and study packs."
              : "Daily practice sets only."}
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="agent-expiry">Expires after</Label>
          <Select
            id="agent-expiry"
            value={expiresInDays}
            onChange={(event) => setExpiresInDays(Number(event.target.value))}
          >
            {AGENT_EXPIRY_DAYS.map((days) => (
              <option key={days} value={days}>
                {days} days
              </option>
            ))}
          </Select>
        </div>
        <Button type="submit" className="w-full" disabled={pending !== null}>
          {pending === "create" ? "Creating…" : "Create token"}
        </Button>
      </form>

      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {created ? (
        <div className="space-y-3 rounded-lg border border-primary bg-card px-4 py-3">
          <Label htmlFor="agent-token">New token</Label>
          <Input id="agent-token" readOnly value={created.token} className="font-mono text-sm" />
          <p className="text-sm text-muted-foreground" role="status">
            {copied ? "Copied. " : ""}This token is shown only once. Keep it somewhere private.
          </p>
          <div className="flex gap-2">
            <Button type="button" className="flex-1" onClick={() => void copy()}>
              {copied ? "Copied" : "Copy token"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => {
                setCreated(null);
                setError(null);
              }}
            >
              Done
            </Button>
          </div>
        </div>
      ) : null}

      {view.tokens.length === 0 ? (
        <p className="text-sm text-muted-foreground">No AI connections yet.</p>
      ) : (
        <ul className="space-y-3">
          {view.tokens.map((token) => (
            <li
              key={token.id}
              className="space-y-2 rounded-lg border border-border bg-card px-4 py-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium break-all">{token.name}</p>
                <Badge>{SCOPE_LABEL[token.scope] ?? token.scope}</Badge>
                {token.status === "active" ? null : (
                  <Badge variant="muted">
                    {token.status === "revoked" ? "Revoked" : "Expired"}
                  </Badge>
                )}
              </div>
              <p className="font-mono text-xs text-muted-foreground">{token.prefix}…</p>
              <p className="text-sm text-muted-foreground">
                {token.lastUsed ? `Last used ${token.lastUsed}` : "Not used yet"}
              </p>
              {token.status === "active" ? (
                <p className="text-sm text-muted-foreground">Expires {token.expires}</p>
              ) : null}
              {token.status === "active" && confirming === token.id ? (
                <div className="space-y-2">
                  <p className="text-sm">The AI agent will lose access.</p>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={pending !== null}
                      onClick={() => void revoke(token)}
                    >
                      Yes, revoke
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setConfirming(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : token.status === "active" ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  aria-label={`Revoke ${token.name}`}
                  disabled={pending !== null}
                  onClick={() => setConfirming(token.id)}
                >
                  {pending === token.id ? "Revoking…" : "Revoke"}
                </Button>
              ) : token.status === "revoked" && confirming === token.id ? (
                <div className="space-y-2">
                  <p className="text-sm">
                    This permanently deletes the connection and its activity history. Content it
                    published stays on SpeakGround.
                  </p>
                  <KoreanHint>
                    연결과 활동 기록이 영구적으로 삭제돼요. 게시한 내용은 그대로 남아요.
                  </KoreanHint>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={pending !== null}
                      onClick={() => void revoke(token, true)}
                    >
                      Yes, delete
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setConfirming(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : token.status === "revoked" ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  aria-label={`Delete ${token.name}`}
                  disabled={pending !== null}
                  onClick={() => setConfirming(token.id)}
                >
                  {pending === token.id ? "Deleting…" : "Delete"}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-semibold">Recent AI actions</h3>
        {view.actions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No AI actions yet.</p>
        ) : (
          <ul className="space-y-2">
            {view.actions.map((action) => (
              <li key={action.id} className="rounded-lg border border-border bg-card px-4 py-2">
                <p className="text-sm font-medium">
                  {TOOL_LABEL[action.tool] ?? action.tool}
                  {action.status === "error" ? " (failed)" : ""}
                  {action.status === "pending" ? " (in progress)" : ""}
                </p>
                <p className="text-sm text-muted-foreground">
                  {action.tokenName} · {action.when}
                </p>
                {action.link ? (
                  <Link href={action.link} className="text-sm font-medium text-primary">
                    Open
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
