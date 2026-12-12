import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-1 focus-visible:ring-site-accent/40 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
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
        /** Post figures: mono, hairline border; aria-disabled keeps focus. */
        figure:
          "border border-site-border font-mono text-2xs font-normal text-site-text-secondary hover:border-site-border-hover hover:text-site-text focus-visible:ring-2 focus-visible:ring-site-accent aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:border-site-border aria-disabled:hover:text-site-text-secondary",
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

/**
 * For links, put `buttonVariants` on a plain `<a>` or `<Link>` instead of
 * `render`: Base UI gives a non-<button> element `role="button"`.
 */
function Button({
  className,
  variant,
  size,
  ...props
}: Omit<ButtonPrimitive.Props, "className"> &
  VariantProps<typeof buttonVariants> & { className?: string }) {
  return (
    <ButtonPrimitive
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
