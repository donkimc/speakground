import { InfoPage } from "@/components/info-page";
import { currentLocale } from "@/lib/current-locale";
import { INFO_PAGES } from "@/lib/info-pages";

export const dynamic = "force-dynamic";

export default async function TermsPage() {
  const locale = await currentLocale();
  return <InfoPage page={INFO_PAGES.terms[locale]} />;
}
