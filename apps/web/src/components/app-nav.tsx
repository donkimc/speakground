"use client";

import { BottomNav, BottomNavItem } from "@fluentloop/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Main tabs. Study lives under Me and Home to keep five tabs at 360px. */
const TABS = [
  { href: "/", label: "Home", match: (path: string) => path === "/" },
  { href: "/events", label: "Events", match: (path: string) => path.startsWith("/events") },
  { href: "/chat", label: "Chat", match: (path: string) => path.startsWith("/chat") },
  { href: "/board", label: "Board", match: (path: string) => path.startsWith("/board") },
  {
    href: "/me",
    label: "Me",
    match: (path: string) =>
      ["/me", "/progress", "/host", "/practice", "/notebook", "/placement"].some((p) =>
        path.startsWith(p),
      ),
  },
] as const;

export function AppNav() {
  const pathname = usePathname();
  return (
    <BottomNav aria-label="Main">
      {TABS.map((tab) => (
        <BottomNavItem key={tab.href} asChild active={tab.match(pathname)}>
          <Link href={tab.href}>{tab.label}</Link>
        </BottomNavItem>
      ))}
    </BottomNav>
  );
}
