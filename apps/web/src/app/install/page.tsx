import Link from "next/link";

import { BackArrow } from "@/components/back-arrow";
import { InstallGuide } from "@/components/install-guide";
import { Logo } from "@/components/logo";
import { currentLocale } from "@/lib/current-locale";
import { INSTALL_COPY } from "@/lib/install-copy";

export const dynamic = "force-dynamic";

export default async function InstallPage() {
  const locale = await currentLocale();
  const copy = INSTALL_COPY[locale];
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8">
      <div className="flex items-center gap-1">
        <BackArrow />
        <Link
          href="/"
          className="rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <Logo />
        </Link>
      </div>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">{copy.title}</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{copy.body}</p>
      <div className="mt-8">
        <InstallGuide copy={copy} />
      </div>
    </main>
  );
}
