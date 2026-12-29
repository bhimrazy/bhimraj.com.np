import { Dialog } from "@base-ui/react/dialog";
import { Cross2Icon } from "@radix-ui/react-icons";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { ResistorLesson } from "./resistor-lesson";

/** The resistor lesson over the lab, which stays as it was. */
export function ResistorDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <Dialog.Root open={open} onOpenChange={onClose}>
      <Dialog.Portal>
        {/* Forced: a dialog over another one gets none by default. */}
        <Dialog.Backdrop
          forceRender
          className="fixed inset-0 z-110 bg-black/50"
        />
        <Dialog.Popup
          initialFocus={heading}
          className="fixed inset-x-0 bottom-0 z-110 max-h-dvh overflow-y-auto overscroll-contain rounded-t-2xl border border-site-border bg-site-bg p-5 text-site-text outline-none sm:inset-0 sm:m-auto sm:h-fit sm:max-w-xl sm:rounded-2xl sm:p-7 dark:border-white/10"
        >
          <div className="mb-4 flex items-center justify-between gap-4">
            <Dialog.Title className="font-display text-sm font-medium text-site-text-secondary">
              Resistor colour code
            </Dialog.Title>
            <Dialog.Close
              render={
                <Button
                  variant="muted"
                  size="touch"
                  className="-my-2 -mr-2 w-11 px-0"
                  aria-label="Close"
                />
              }
            >
              <Cross2Icon aria-hidden />
            </Dialog.Close>
          </div>
          <ResistorLesson heading={heading} onDone={onClose} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
