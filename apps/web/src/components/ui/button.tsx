import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";

/**
 * Shared by the course variants: amber outline focus ring instead of the
 * default ring, wrapping labels, 14px icons, and a disabled button that
 * keeps its cursor.
 */
const course = [
  focusRing,
  "focus-visible:ring-0 focus-visible:outline-solid gap-1.5 whitespace-normal disabled:pointer-events-auto disabled:cursor-not-allowed motion-reduce:transition-none [&_svg]:size-3.5",
];

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-site-accent/40 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-site-text text-site-bg shadow hover:bg-site-text/90",
        destructive: "bg-red-500 text-gray-50 shadow-sm hover:bg-red-500/90",
        outline:
          "border border-site-border/50 bg-transparent shadow-sm hover:bg-site-bg-secondary hover:text-site-text dark:border-white/6 dark:hover:bg-site-bg-secondary",
        secondary:
          "bg-site-bg-secondary text-site-text shadow-sm hover:bg-site-bg-secondary/80",
        ghost:
          "hover:bg-site-bg-secondary hover:text-site-text dark:hover:bg-site-bg-secondary/60",
        link: "text-site-accent-text underline-offset-4 hover:underline",
        /** Course: the one thing to do next. */
        accent: [
          course,
          "shrink-0 rounded-lg bg-site-accent font-semibold text-site-on-accent hover:bg-site-accent/85 disabled:hover:bg-site-accent",
        ],
        /** Course: bordered action. */
        bordered: [
          course,
          "shrink-0 rounded-lg border border-site-border font-medium text-site-text hover:border-site-border-hover hover:bg-site-bg-secondary dark:border-white/10",
        ],
        /** Course: underlined text action inside a run panel. */
        text: [
          course,
          "min-h-11 justify-start rounded-md font-medium text-site-text-secondary underline decoration-site-border underline-offset-4 hover:text-site-text hover:decoration-site-text-tertiary md:pointer-fine:min-h-8",
        ],
        /** Course: quiet underlined text action inside a practice card. */
        quiet: [
          course,
          "min-h-11 justify-start rounded-sm font-normal text-site-text-secondary underline decoration-site-border-hover underline-offset-4 hover:text-site-text hover:decoration-site-text-tertiary",
        ],
        /** Post figures: mono, hairline border; aria-disabled keeps focus. */
        figure:
          "border border-site-border font-mono font-normal text-2xs text-site-text-secondary hover:border-site-border-hover focus-visible:ring-2 focus-visible:ring-site-accent hover:text-site-text aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:border-site-border aria-disabled:hover:text-site-text-secondary",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-8",
        icon: "h-9 w-9",
        "icon-sm": "size-8",
        /** 44px target on touch screens (course buttons). */
        touch: "h-11 px-4",
        "touch-sm": "h-11 px-3.5 md:pointer-fine:h-9",
        /** No box of its own; the variant sets the height. */
        bare: "",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button };
