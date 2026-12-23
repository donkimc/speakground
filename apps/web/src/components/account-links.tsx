import type { Locale } from "@fluentloop/core";
import Link from "next/link";

import { LanguageToggle } from "@/components/language-toggle";
import { MadeBy } from "@/components/made-by";
import type { AppCopy } from "@/lib/copy";

/** Language and legal links for a signed-in member. The public footer is hidden then. */
export function AccountLinks({ copy, locale }: { copy: AppCopy; locale: Locale }) {
  return (
    <section className="mt-10 space-y-4 border-t border-border pt-6 text-sm text-muted-foreground">
      <LanguageToggle locale={locale} />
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
    </section>
  );
}
