import Link from "next/link";

import { BackArrow } from "@/components/back-arrow";
import { Logo } from "@/components/logo";
import type { InfoPageCopy } from "@/lib/info-pages";

export function InfoPage({ page }: { page: InfoPageCopy }) {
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
      <h1 className="mt-6 text-3xl font-semibold tracking-tight text-foreground">{page.title}</h1>
      <div className="mt-8 space-y-6">
        {page.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-lg font-semibold text-foreground">{section.heading}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{section.body}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
