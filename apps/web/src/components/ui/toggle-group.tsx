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
        "inline-flex h-8 items-center rounded-md border border-site-border p-0.5 max-sm:h-11",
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
    // Phones get a 44px-tall group; on wider screens the pseudo-element stretches the tap area to about 40px.
    <TogglePrimitive
      className={cn(
        "relative h-full rounded-sm px-2.5 font-mono text-2xs text-site-text-secondary transition-colors after:absolute after:inset-x-0 after:-inset-y-2 hover:text-site-text focus-visible:ring-2 focus-visible:ring-site-accent focus-visible:outline-none data-pressed:bg-site-bg-tertiary data-pressed:text-site-text max-sm:text-xs",
        className,
      )}
      {...props}
    />
  );
}

export { ToggleGroup, ToggleGroupItem };
