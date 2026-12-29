import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";

/** Code blocks get a copy button. */
export function Pre({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<"pre">) {
  return (
    <pre className={cn("group relative", className)} {...props}>
      {children}
      <CopyButton />
    </pre>
  );
}
