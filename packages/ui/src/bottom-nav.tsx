import { Slot } from "@radix-ui/react-slot";
import type { ComponentProps } from "react";

import { cn } from "./cn";

/**
 * Tab bar fixed to the bottom of the screen. Pages that show it need bottom
 * padding (`pb-28`) so content is not hidden underneath.
 */
export function BottomNav({ className, children, ...props }: ComponentProps<"nav">) {
  return (
    <nav
      className={cn(
        "fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card/50 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150",
        "reduced-transparency:bg-card reduced-transparency:backdrop-filter-none",
        className,
      )}
      {...props}
    >
      <ul className="mx-auto flex max-w-md">{children}</ul>
    </nav>
  );
}

export interface BottomNavItemProps extends ComponentProps<"a"> {
  active?: boolean;
  /** Render the child (e.g. a Next.js Link) with tab styles. */
  asChild?: boolean;
}

export function BottomNavItem({ active, asChild, className, ...props }: BottomNavItemProps) {
  const Component = asChild ? Slot : "a";
  return (
    <li className="flex-1">
      <Component
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-16 w-full flex-col items-center justify-center gap-0.5 text-[11px] leading-none font-medium",
          "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
          active ? "text-primary" : "text-muted-foreground hover:text-foreground",
          className,
        )}
        {...props}
      />
    </li>
  );
}
