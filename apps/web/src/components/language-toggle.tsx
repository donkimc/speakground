"use client";

import type { Locale } from "@fluentloop/core";
import { useRouter } from "next/navigation";

import { LOCALE_COOKIE } from "@/lib/locale-cookie";

export function LanguageToggle({ locale }: { locale: Locale }) {
  const router = useRouter();

  function choose(next: Locale) {
    if (next === locale) return;
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${LOCALE_COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
    router.refresh();
  }

  return (
    <div
      role="group"
      aria-label={locale === "ko" ? "언어" : "Language"}
      className="inline-flex rounded-full border border-border bg-card p-0.5 text-sm font-bold"
    >
      <button
        type="button"
        aria-pressed={locale === "en"}
        onClick={() => choose("en")}
        className={
          locale === "en"
            ? "rounded-full bg-primary px-3 py-1 text-primary-foreground"
            : "rounded-full px-3 py-1 text-muted-foreground"
        }
      >
        EN
      </button>
      <button
        type="button"
        aria-pressed={locale === "ko"}
        onClick={() => choose("ko")}
        className={
          locale === "ko"
            ? "rounded-full bg-primary px-3 py-1 text-primary-foreground"
            : "rounded-full px-3 py-1 text-muted-foreground"
        }
      >
        한
      </button>
    </div>
  );
}
