"use client";

import { Badge, Button } from "@fluentloop/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { ReportItem } from "@/lib/host";

const KIND_LABEL: Record<string, string> = {
  message: "Chat message",
  post: "Post",
  comment: "Comment",
  photo: "Photo",
};

export function ReportList({ reports }: { reports: ReportItem[] }) {
  const router = useRouter();
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(item: ReportItem, action: "dismiss" | "remove") {
    const key = `${item.targetKind}:${item.targetId}`;
    if (action === "remove" && !window.confirm("Remove this for everyone?")) return;
    setPendingKey(key);
    setError(null);
    try {
      const response = await fetch("/api/host/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetKind: item.targetKind, targetId: item.targetId, action }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not update the report.");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setPendingKey(null);
    }
  }

  return (
    <section className="space-y-3" aria-labelledby="reports-heading">
      <h2 id="reports-heading" className="text-lg font-semibold">
        Reports <Badge variant="muted">{reports.length}</Badge>
      </h2>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {reports.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing reported.</p>
      ) : (
        <ul className="space-y-3">
          {reports.map((item) => {
            const key = `${item.targetKind}:${item.targetId}`;
            return (
              <li key={key} className="space-y-2 rounded-lg border border-border bg-card px-4 py-3">
                <p className="text-sm text-muted-foreground">
                  {KIND_LABEL[item.targetKind] ?? item.targetKind}
                  {item.author ? ` by ${item.author}` : ""} · reported {item.count}×
                </p>
                <p className="text-sm whitespace-pre-wrap">
                  {item.text ?? (
                    <span className="text-muted-foreground italic">Already removed</span>
                  )}
                </p>
                {item.link ? (
                  <Link href={item.link} className="text-sm font-medium text-primary">
                    Open
                  </Link>
                ) : null}
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    className="flex-1"
                    disabled={pendingKey === key}
                    onClick={() => void act(item, "dismiss")}
                  >
                    Dismiss
                  </Button>
                  <Button
                    type="button"
                    className="flex-1"
                    disabled={pendingKey === key || item.text === null}
                    onClick={() => void act(item, "remove")}
                  >
                    Remove
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
