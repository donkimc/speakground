import "./globals.css";

import { findMembershipForUser } from "@fluentloop/db";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";

import { CookieBanner } from "@/components/cookie-banner";
import { LocaleProvider } from "@/components/locale-provider";
import { RegisterSw } from "@/components/register-sw";
import { SessionRefresh } from "@/components/session-refresh";
import { SiteFooter } from "@/components/site-footer";
import { COPY } from "@/lib/copy";
import { currentLocale } from "@/lib/current-locale";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from "@/lib/site";

const plex = localFont({
  src: [
    { path: "../fonts/plex-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/plex-600.woff2", weight: "600", style: "normal" },
    { path: "../fonts/plex-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-plex",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  openGraph: {
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    siteName: SITE_NAME,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
  },
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#9ed4f8",
};

/** Signed-in active members use Me for language and legal links, not the public footer. */
async function showPublicFooter(): Promise<boolean> {
  try {
    const session = await getSession();
    const consentedAt = session
      ? (session.user as { consentedAt?: Date | string | null }).consentedAt
      : null;
    if (!session || !consentedAt) return true;
    const membership = await findMembershipForUser(getDb(), session.user.id);
    return membership?.status !== "active";
  } catch {
    return true;
  }
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await currentLocale();
  const publicFooter = await showPublicFooter();
  return (
    <html lang={locale} className={plex.variable}>
      <body className="flex min-h-dvh flex-col font-sans">
        <LocaleProvider locale={locale}>
          <RegisterSw />
          <SessionRefresh />
          {children}
          {publicFooter ? <SiteFooter copy={COPY[locale]} locale={locale} /> : null}
          <CookieBanner copy={COPY[locale]} />
        </LocaleProvider>
      </body>
    </html>
  );
}
