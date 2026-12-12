"use client";

import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { cn } from "@/lib/utils";

/** Base UI parts also take a state function as className; these take a string. */
type WithClassName<P> = Omit<P, "className"> & { className?: string };

type PositionerProps = Pick<
  MenuPrimitive.Positioner.Props,
  "align" | "alignOffset" | "side" | "sideOffset"
>;

const DropdownMenu = MenuPrimitive.Root;

const DropdownMenuTrigger = MenuPrimitive.Trigger;

function DropdownMenuContent({
  className,
  align,
  alignOffset,
  side,
  sideOffset = 4,
  ...props
}: WithClassName<MenuPrimitive.Popup.Props> & PositionerProps) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner
        className="isolate z-50 outline-none"
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
      >
        {/* The popup takes focus when the pointer leaves an item; hide that ring. */}
        <MenuPrimitive.Popup
          className={cn(
            "max-h-(--available-height) min-w-[8rem] overflow-x-hidden overflow-y-auto rounded-md border border-site-border bg-site-card p-1 text-site-text shadow-md outline-none",
            "origin-(--transform-origin) data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
            className,
          )}
          {...props}
        />
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  );
}

/**
 * Use `onClick` to act on an item. `onSelect` is left out of the props: on
 * Base UI it is the DOM text-selection event, so it would never fire.
 */
function DropdownMenuItem({
  className,
  inset,
  ...props
}: Omit<WithClassName<MenuPrimitive.Item.Props>, "onSelect"> & {
  inset?: boolean;
}) {
  return (
    <MenuPrimitive.Item
      className={cn(
        "relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm transition-colors outline-none select-none focus:bg-site-bg-secondary focus:text-site-text data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&>svg]:size-4 [&>svg]:shrink-0",
        inset && "pl-8",
        className,
      )}
      {...props}
    />
  );
}

export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
};
