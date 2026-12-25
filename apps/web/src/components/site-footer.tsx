import type { Locale } from "@fluentloop/core";
import Link from "next/link";

import { LanguageToggle } from "@/components/language-toggle";
import { MadeBy } from "@/components/made-by";
import type { AppCopy } from "@/lib/copy";

export function SiteFooter({ copy, locale }: { copy: AppCopy; locale: Locale }) {
  return (
    <footer className="print-hide mt-auto border-t border-border bg-card px-4 py-8 pb-28 text-sm text-muted-foreground">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <div className="flex justify-end">
          <LanguageToggle locale={locale} />
        </div>
        <nav aria-label={copy.footerHow} className="flex flex-wrap gap-x-4 gap-y-2">
          <Link href="/how-it-works" className="font-semibold text-foreground hover:underline">
            {copy.footerHow}
          </Link>
          <Link href="/install" className="font-semibold text-foreground hover:underline">
            {copy.footerAddApp}
          </Link>
          <Link href="/terms" className="font-semibold text-foreground hover:underline">
            {copy.footerTerms}
          </Link>
          <Link href="/privacy" className="font-semibold text-foreground hover:underline">
            {copy.footerPrivacy}
          </Link>
          <a
            href="mailto:don@intosignal.com"
            className="font-semibold text-foreground hover:underline"
          >
            {copy.footerContact}
          </a>
        </nav>
        <p>© 2027 SpeakGround</p>
        <MadeBy copy={copy} />
      </div>
    </footer>
  );
}
