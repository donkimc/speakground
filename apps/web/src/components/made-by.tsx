import type { AppCopy } from "@/lib/copy";

const INTOSIGNAL_URL = "https://www.intosignal.com";

/** Credit line. IntoSignal links to the company site. */
export function MadeBy({ copy }: { copy: AppCopy }) {
  return (
    <p>
      {copy.footerMadeByBefore}
      <a href={INTOSIGNAL_URL} className="font-semibold text-foreground hover:underline">
        {copy.footerMadeByName}
      </a>
      {copy.footerMadeByAfter}
    </p>
  );
}
