import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "./cn";

const buttonVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-[14px] text-sm font-bold transition-transform active:translate-y-[3px] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        // 1px light top rim. The bottom border stays the press edge.
        primary:
          "inset-shadow-[0_1px_0_0_rgb(255_255_255_/_0.6)] border-b-4 border-primary-edge bg-primary text-primary-foreground",
        secondary:
          "inset-shadow-[0_1px_0_0_rgb(255_255_255_/_0.6)] border-2 border-b-4 border-border border-t-white/75 bg-card text-accent-foreground",
        ghost: "hover:bg-muted",
      },
      size: {
        md: "h-11 px-5",
        sm: "h-9 px-3",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps extends ComponentProps<"button">, VariantProps<typeof buttonVariants> {
  /** Render the child element (e.g. a link) with button styles. */
  asChild?: boolean;
}

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Component = asChild ? Slot : "button";
  return <Component className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
