import type { Locale } from "@fluentloop/core";
import { Button, KoreanHint } from "@fluentloop/ui";
import Link from "next/link";

import type { AppCopy } from "@/lib/copy";
import { INSTALL_COPY } from "@/lib/install-copy";

import { AndroidInstallButton } from "./android-install-button";
import { HomeCarousel, type HomeCarouselSlide } from "./home-carousel";
import { Logo } from "./logo";
import { SignOutButton } from "./sign-out-button";

export function PublicIntro({
  copy,
  locale,
  signedIn,
  slides,
  koreanHint,
}: {
  copy: AppCopy;
  locale: Locale;
  signedIn: boolean;
  slides: readonly HomeCarouselSlide[];
  koreanHint?: string;
}) {
  const install = INSTALL_COPY[locale];
  return (
    <main className="min-h-dvh bg-canvas px-4 py-6">
      <div className="mx-auto max-w-3xl overflow-hidden rounded-[20px] border border-border bg-card">
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <Logo />
          {signedIn ? (
            <Button asChild size="sm">
              <Link href="/onboarding">{copy.introFinish}</Link>
            </Button>
          ) : (
            <Button asChild size="sm">
              <Link href="/join?intent=login">{copy.introSignIn}</Link>
            </Button>
          )}
        </div>

        <div className="settle max-w-xl px-5 pt-9 pb-2">
          <p className="text-xs font-bold tracking-wide text-accent-foreground uppercase">
            {copy.introEyebrow}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{copy.introTitle}</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{copy.introBody}</p>
          {signedIn ? (
            <div className="mt-5 flex max-w-xs flex-col gap-3">
              <Button asChild>
                <Link href="/onboarding">{copy.introFinish}</Link>
              </Button>
              <SignOutButton />
            </div>
          ) : (
            <Button asChild className="mt-5 max-w-xs">
              <Link href="/join">{copy.introEnter}</Link>
            </Button>
          )}
        </div>

        <ol className="grid list-none gap-3 px-5 py-6 sm:grid-cols-3">
          {[
            [copy.step1Title, copy.step1Body],
            [copy.step2Title, copy.step2Body],
            [copy.step3Title, copy.step3Body],
          ].map(([title, body], index) => (
            <li
              key={title}
              className="settle rounded-[14px] bg-background p-3.5 text-sm leading-relaxed"
              style={{ animationDelay: `${index * 0.12}s` }}
            >
              <strong className="mb-1 block">{title}</strong>
              {body}
            </li>
          ))}
        </ol>

        <div className="space-y-3 px-5 pb-6">
          <div className="space-y-1">
            <h2 className="text-base font-semibold">{copy.showcaseTitle}</h2>
            {koreanHint ? <KoreanHint>{koreanHint}</KoreanHint> : null}
          </div>
          <HomeCarousel
            slides={slides}
            previousLabel={locale === "ko" ? "이전" : "Previous"}
            nextLabel={locale === "ko" ? "다음" : "Next"}
          />
        </div>

        <div className="space-y-3 border-t border-border px-5 py-6">
          <h2 className="text-base font-semibold">{install.sectionTitle}</h2>
          <Link
            href="/install"
            className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline"
          >
            {install.iphoneLink}
          </Link>
          <AndroidInstallButton
            label={install.androidButton}
            ready={install.androidReady}
            installed={install.androidInstalled}
            fallback={install.androidMeFallback}
            guideHref="/install#android"
          />
        </div>
      </div>
    </main>
  );
}
