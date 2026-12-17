"use client";

import { Textarea } from "@fluentloop/ui";
import { useState } from "react";

function CopyIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <rect
        x="9"
        y="9"
        width="11"
        height="11"
        rx="2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M5 15V5a2 2 0 0 1 2-2h10"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path
        d="M5 12.5 9.5 17 19 7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A read-only prompt with the copy icon inside the box, at the top right. */
export function PromptBox({ id, label, value }: { id: string; label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      const node = document.getElementById(id);
      if (node instanceof HTMLTextAreaElement) {
        node.focus();
        node.select();
      }
    }
  }

  return (
    <div className="relative">
      <Textarea id={id} readOnly value={value} aria-label={label} className="min-h-48 pr-14" />
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={copied ? "Copied" : "Copy"}
        className="absolute top-2 right-2 inline-flex size-11 items-center justify-center rounded-lg text-accent-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
      </button>
    </div>
  );
}
