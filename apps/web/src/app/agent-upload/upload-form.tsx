"use client";

import { fitWithin, PHOTO_MAX_EDGE } from "@fluentloop/core";
import { Button, KoreanHint, Label } from "@fluentloop/ui";
import Link from "next/link";
import { useEffect, useState } from "react";
import { z } from "zod";

const detailsSchema = z.object({
  kind: z.enum(["pdf", "photo"]),
  eventTitle: z.string().nullable(),
  fileName: z.string().nullable(),
  caption: z.string().nullable(),
  replaces: z.string().nullable(),
  replacing: z.boolean(),
  maxBytes: z.number(),
  used: z.boolean(),
});
type Details = z.infer<typeof detailsSchema>;

const errorSchema = z.object({ error: z.string() });
const savedSchema = z.object({
  url: z.string(),
  eventUrl: z.string().optional(),
  kind: z.enum(["pdf", "photo"]),
});

function errorText(data: unknown, fallback: string): string {
  const parsed = errorSchema.safeParse(data);
  return parsed.success ? parsed.data.error : fallback;
}

function currentTicket(): string {
  return window.location.hash.slice(1);
}

/** Convert phone formats such as HEIC when this browser can read them. */
async function prepareFile(file: File, kind: Details["kind"]): Promise<Blob> {
  if (kind === "pdf") return file;
  if (["image/jpeg", "image/png", "image/webp"].includes(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    try {
      const size = fitWithin(bitmap.width, bitmap.height, PHOTO_MAX_EDGE);
      const canvas = document.createElement("canvas");
      canvas.width = size.width;
      canvas.height = size.height;
      const context = canvas.getContext("2d");
      if (!context) return file;
      context.drawImage(bitmap, 0, 0, size.width, size.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.85),
      );
      return blob ?? file;
    } finally {
      bitmap.close();
    }
  } catch {
    return file;
  }
}

function localPath(url: string): string {
  const parsed = new URL(url, window.location.origin);
  return `${parsed.pathname}${parsed.search}`;
}

export function AgentUploadForm() {
  const [details, setDetails] = useState<Details | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ href: string; label: string } | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setDetails(null);
      setError(null);
      setFile(null);
      setSaved(null);
      const ticket = currentTicket();
      if (!ticket) {
        setError("This upload link is incomplete. Ask the AI agent for a new one.");
        return;
      }
      try {
        const response = await fetch("/api/mcp/upload", {
          headers: { Authorization: `Upload ${ticket}` },
          cache: "no-store",
        });
        const data: unknown = await response.json().catch(() => null);
        if (!active) return;
        const parsed = detailsSchema.safeParse(data);
        if (!response.ok || !parsed.success) {
          setError(errorText(data, "Could not open this upload link."));
          return;
        }
        setDetails(parsed.data);
      } catch {
        if (active) setError("Could not reach the server.");
      }
    }
    void load();
    const onChange = () => void load();
    window.addEventListener("hashchange", onChange);
    return () => {
      active = false;
      window.removeEventListener("hashchange", onChange);
    };
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!details) return;
    if (!file) {
      setError("Choose a file.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const body = await prepareFile(file, details.kind);
      if (body.size === 0) {
        setError("Choose a file.");
        return;
      }
      if (body.size > details.maxBytes) {
        setError(`Keep the file under ${details.maxBytes / (1024 * 1024)} MB.`);
        return;
      }
      const response = await fetch("/api/mcp/upload", {
        method: "PUT",
        headers: {
          Authorization: `Upload ${currentTicket()}`,
          "Content-Type": "application/octet-stream",
        },
        body,
      });
      const data: unknown = await response.json().catch(() => null);
      const parsed = savedSchema.safeParse(data);
      if (!response.ok || !parsed.success) {
        setError(errorText(data, "Could not upload that file."));
        return;
      }
      const target = parsed.data.eventUrl ?? parsed.data.url;
      setSaved({
        href: localPath(target),
        label: parsed.data.eventUrl ? "Open meetup" : "Open photo",
      });
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  const pdf = details?.kind !== "photo";
  const title = !details
    ? "Upload to SpeakGround"
    : details.replacing
      ? pdf
        ? "Replace PDF"
        : "Replace photo"
      : pdf
        ? "Upload PDF"
        : "Upload photo";

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <KoreanHint>AI 에이전트가 요청한 파일을 올려요.</KoreanHint>
      </div>

      {!details && !error ? (
        <p className="text-sm text-muted-foreground" role="status">
          Loading…
        </p>
      ) : null}

      {details ? (
        <dl className="space-y-3 rounded-lg border border-border bg-card px-4 py-3 text-sm">
          <div>
            <dt className="text-muted-foreground">Destination</dt>
            <dd className="font-medium break-words">{details.eventTitle ?? "Group album"}</dd>
          </div>
          {details.fileName ? (
            <div>
              <dt className="text-muted-foreground">Published file name</dt>
              <dd className="font-medium break-all">{details.fileName}</dd>
            </div>
          ) : null}
          {details.caption ? (
            <div>
              <dt className="text-muted-foreground">Caption</dt>
              <dd className="break-words">{details.caption}</dd>
            </div>
          ) : null}
          {details.replacing ? (
            <div>
              <dt className="text-muted-foreground">Replaces</dt>
              <dd className="break-words">{details.replaces}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      {saved ? (
        <div className="space-y-3">
          <p role="status" className="font-medium">
            Published to SpeakGround.
          </p>
          <Link href={saved.href} className="font-medium text-primary underline">
            {saved.label}
          </Link>
        </div>
      ) : details?.used ? (
        <p className="text-sm" role="status">
          This upload link was already used. Ask the AI agent for a new one to upload another file.
        </p>
      ) : details ? (
        <form className="space-y-4" onSubmit={(event) => void submit(event)}>
          <div className="space-y-2">
            <Label htmlFor="agent-upload-file">{pdf ? "PDF file" : "Photo"}</Label>
            <input
              id="agent-upload-file"
              type="file"
              required
              accept={pdf ? ".pdf,application/pdf" : "image/*"}
              aria-describedby="agent-upload-help"
              disabled={busy}
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setError(null);
              }}
              className="block w-full rounded-lg text-base file:mr-3 file:rounded-lg file:border file:border-border file:bg-card file:px-3 file:py-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            />
            <p id="agent-upload-help" className="text-sm text-muted-foreground">
              {pdf
                ? `PDF, up to ${details.maxBytes / (1024 * 1024)} MB.`
                : `JPEG, PNG, or WebP, up to ${details.maxBytes / (1024 * 1024)} MB. Location information is removed automatically.`}
            </p>
          </div>
          <div className="space-y-1">
            <Button type="submit" className="w-full" disabled={busy || !file}>
              {busy ? "Uploading…" : details.replacing ? "Replace and publish" : "Publish"}
            </Button>
            <p className="text-sm text-muted-foreground">Members will see it right away.</p>
          </div>
        </form>
      ) : null}

      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
