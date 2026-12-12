"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group";
import { cn } from "@/lib/utils";

/* Segmented control in the figure style: mono, small, hairline border. */

function ToggleGroup<Value extends string>({
  className,
  ...props
}: Omit<ToggleGroupPrimitive.Props<Value>, "className"> & {
  className?: string;
}) {
  return (
    <ToggleGroupPrimitive
      className={cn(
        "inline-flex h-8 items-center rounded-md border border-site-border p-0.5",
        className,
      )}
      {...props}
    />
  );
}

function ToggleGroupItem<Value extends string>({
  className,
  ...props
}: Omit<TogglePrimitive.Props<Value>, "className"> & { className?: string }) {
  return (
    <TogglePrimitive
      className={cn(
        "h-full rounded-sm px-2.5 font-mono text-2xs text-site-text-secondary transition-colors hover:text-site-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-accent data-pressed:bg-site-bg-tertiary data-pressed:text-site-text",
        className,
      )}
      {...props}
    />
  );
}

export { ToggleGroup, ToggleGroupItem };
