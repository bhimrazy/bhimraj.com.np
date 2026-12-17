"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cn } from "@/lib/utils";

/* Underlined text tabs. Base UI handles arrow keys and roving tabindex. */

function Tabs(props: TabsPrimitive.Root.Props) {
  return <TabsPrimitive.Root {...props} />;
}

function TabsList({
  className,
  ...props
}: Omit<TabsPrimitive.List.Props, "className"> & { className?: string }) {
  return (
    <TabsPrimitive.List
      className={cn("flex items-center gap-5", className)}
      {...props}
    />
  );
}

function TabsTab({
  className,
  ...props
}: Omit<TabsPrimitive.Tab.Props, "className"> & { className?: string }) {
  return (
    <TabsPrimitive.Tab
      className={cn(
        "-mb-px inline-flex min-h-11.5 items-center rounded-t-sm border-b-2 border-transparent font-display text-sm font-medium text-site-text-secondary transition-colors hover:text-site-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent data-active:border-site-accent data-active:text-site-text",
        className,
      )}
      {...props}
    />
  );
}

function TabsPanel({
  className,
  ...props
}: Omit<TabsPrimitive.Panel.Props, "className"> & { className?: string }) {
  return (
    <TabsPrimitive.Panel
      className={cn(
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent",
        className,
      )}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsPanel, TabsTab };
