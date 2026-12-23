"use client";

import { BottomNav, BottomNavItem } from "@fluentloop/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { useLocale } from "@/components/locale-provider";
import { COPY } from "@/lib/copy";

const TABS = [
  { href: "/", key: "home", icon: "home", match: (path: string) => path === "/" },
  {
    href: "/events",
    key: "events",
    icon: "events",
    match: (path: string) => path.startsWith("/events"),
  },
  { href: "/chat", key: "chat", icon: "chat", match: (path: string) => path.startsWith("/chat") },
  {
    href: "/board",
    key: "board",
    icon: "board",
    match: (path: string) => path.startsWith("/board"),
  },
  {
    href: "/study",
    key: "study",
    icon: "study",
    match: (path: string) =>
      ["/study", "/practice", "/notebook", "/progress"].some((p) => path.startsWith(p)),
  },
  {
    href: "/me",
    key: "me",
    icon: "me",
    match: (path: string) => ["/me", "/host", "/placement"].some((p) => path.startsWith(p)),
  },
] as const;

function TabIcon({ name }: { name: (typeof TABS)[number]["icon"] }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      {name === "home" ? (
        <path {...common} d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" />
      ) : null}
      {name === "events" ? (
        <>
          <rect {...common} x="4" y="5" width="16" height="15" rx="2" />
          <path {...common} d="M8 3.5v4M16 3.5v4M4 10h16" />
        </>
      ) : null}
      {name === "chat" ? (
        <path
          {...common}
          d="M6 6h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H10l-4 3.5V15H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z"
        />
      ) : null}
      {name === "board" ? (
        <>
          <rect {...common} x="5" y="3.5" width="14" height="17" rx="2" />
          <path {...common} d="M8 8h8M8 12h8M8 16h5" />
        </>
      ) : null}
      {name === "study" ? (
        <>
          <path {...common} d="M4 6.5A2.5 2.5 0 0 1 6.5 4H12v16H6.5A2.5 2.5 0 0 0 4 22.5z" />
          <path {...common} d="M20 6.5A2.5 2.5 0 0 0 17.5 4H12v16h5.5a2.5 2.5 0 0 1 2.5 2.5z" />
        </>
      ) : null}
      {name === "me" ? (
        <>
          <circle {...common} cx="12" cy="8" r="3" />
          <path {...common} d="M5.5 19.5c1.1-2.8 3.4-4 6.5-4s5.4 1.2 6.5 4" />
        </>
      ) : null}
    </svg>
  );
}

export function AppNav() {
  const pathname = usePathname();
  const copy = COPY[useLocale()];
  return (
    <BottomNav aria-label="Main">
      {TABS.map((tab) => (
        <BottomNavItem key={tab.href} asChild active={tab.match(pathname)}>
          <Link href={tab.href}>
            <TabIcon name={tab.icon} />
            {copy[tab.key]}
          </Link>
        </BottomNavItem>
      ))}
    </BottomNav>
  );
}
