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
    // The group stays h-8 so it lines up with other controls. The
    // pseudo-element reaches past it to make the tap area 42px, 44px on phones.
    <TogglePrimitive
      className={cn(
        "relative h-full rounded-sm px-2.5 font-mono text-2xs text-site-text-secondary transition-colors after:absolute after:inset-x-0 after:-inset-y-2 hover:text-site-text focus-visible:ring-2 focus-visible:ring-site-accent focus-visible:outline-none data-disabled:opacity-50 data-pressed:bg-site-bg-tertiary data-pressed:text-site-text max-sm:text-xs max-sm:after:-inset-y-2.25 forced-colors:data-pressed:bg-[Highlight] forced-colors:data-pressed:text-[HighlightText] forced-colors:data-pressed:forced-color-adjust-none",
        className,
      )}
      {...props}
    />
  );
}

export { ToggleGroup, ToggleGroupItem };
