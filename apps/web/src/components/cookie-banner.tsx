"use client";

import { Button } from "@fluentloop/ui";
import { useEffect, useState } from "react";

import { COOKIE_CHOICE_EVENT, readCookieChoice, writeCookieChoice } from "@/lib/cookie-choice";
import type { AppCopy } from "@/lib/copy";

export function CookieBanner({ copy }: { copy: AppCopy }) {
  const [choice, setChoice] = useState<"accepted" | "refused" | "unknown">("unknown");

  useEffect(() => {
    const sync = () => setChoice(readCookieChoice() ?? "unknown");
    sync();
    window.addEventListener(COOKIE_CHOICE_EVENT, sync);
    return () => window.removeEventListener(COOKIE_CHOICE_EVENT, sync);
  }, []);

  if (choice !== "unknown") return null;

  return (
    <div
      className="print-hide fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card px-4 py-4"
      role="dialog"
      aria-labelledby="cookie-title"
    >
      <div className="mx-auto flex max-w-md flex-col gap-3">
        <div>
          <h2 id="cookie-title" className="font-semibold">
            {copy.cookieTitle}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{copy.cookieBody}</p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            className="flex-1"
            onClick={() => writeCookieChoice("refused")}
          >
            {copy.cookieRefuse}
          </Button>
          <Button type="button" className="flex-1" onClick={() => writeCookieChoice("accepted")}>
            {copy.cookieAccept}
          </Button>
        </div>
      </div>
    </div>
  );
}
