import { Button } from "@fluentloop/ui";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Logo } from "@/components/logo";
import { COPY } from "@/lib/copy";
import { currentLocale } from "@/lib/current-locale";
import { getSession } from "@/lib/session";

import { JoinForm } from "./join-form";

export const dynamic = "force-dynamic";

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ intent?: string }>;
}) {
  let session: Awaited<ReturnType<typeof getSession>> = null;
  try {
    session = await getSession();
  } catch {
    session = null;
  }
  if (session?.user) {
    const consentedAt = (session.user as { consentedAt?: Date | string | null }).consentedAt;
    redirect(consentedAt ? "/" : "/onboarding");
  }

  const params = await searchParams;
  const copy = COPY[await currentLocale()];
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-12">
      <div className="mb-6 flex items-center justify-between gap-3">
        <Link
          href="/"
          aria-label={copy.home}
          className="rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <Logo />
        </Link>
        <Button asChild variant="secondary" size="sm">
          <Link href="/">{copy.home}</Link>
        </Button>
      </div>
      <JoinForm
        returning={params.intent === "login"}
        copy={copy}
      />
    </main>
  );
}
