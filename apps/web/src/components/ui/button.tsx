import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "focus-visible:ring-site-accent/40 inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-1 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-site-text text-site-bg hover:bg-site-text/90 shadow",
        destructive: "bg-red-500 text-gray-50 shadow-sm hover:bg-red-500/90",
        outline:
          "border-site-border/50 hover:bg-site-bg-secondary hover:text-site-text dark:hover:bg-site-bg-secondary border bg-transparent shadow-sm dark:border-white/6",
        secondary:
          "bg-site-bg-secondary text-site-text hover:bg-site-bg-secondary/80 shadow-sm",
        ghost:
          "hover:bg-site-bg-secondary hover:text-site-text dark:hover:bg-site-bg-secondary/60",
        link: "text-site-accent-text underline-offset-4 hover:underline",
        /** Post figures: mono, hairline border; aria-disabled keeps focus. */
        figure:
          "border-site-border text-2xs text-site-text-secondary hover:border-site-border-hover focus-visible:ring-site-accent hover:text-site-text aria-disabled:hover:border-site-border aria-disabled:hover:text-site-text-secondary border font-mono font-normal focus-visible:ring-2 aria-disabled:cursor-default aria-disabled:opacity-40",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-8",
        icon: "h-9 w-9",
        "icon-sm": "size-8",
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
