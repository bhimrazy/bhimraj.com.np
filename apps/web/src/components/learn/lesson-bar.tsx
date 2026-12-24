"use client";

import { Cross2Icon, HamburgerMenuIcon } from "@radix-ui/react-icons";
import {
  type ComponentProps,
  type MouseEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Container } from "@/components/container";
import { nextTabBarScroll } from "@/components/header/tab-bar-scroll";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";
import { CourseOutline } from "./course-outline";

/**
 * Below xl, where there's no sidebar: a thin bar under the site header with
 * the lesson's place in the course and an Outline button that opens the
 * outline in a drawer. It hides while scrolling down and comes back on
 * scroll up or when something in it takes focus.
 */
export function LessonBar({
  number,
  title,
  index,
  total,
  outline,
}: {
  /** "1.2" */
  number: string;
  title: string;
  /** Place among the stage's required lessons, from 1; 0 if optional. */
  index: number;
  total: number;
  outline: ComponentProps<typeof CourseOutline>;
}) {
  const [hidden, setHidden] = useState(false);
  const scroll = useRef({ hidden: false, anchorY: 0 });
  const dialogRef = useRef<HTMLDialogElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dialogId = useId();

  useEffect(() => {
    scroll.current = { hidden: false, anchorY: window.scrollY };
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const root = document.documentElement;
        const next = nextTabBarScroll(
          scroll.current,
          window.scrollY,
          root.scrollHeight - window.innerHeight,
        );
        if (next.hidden !== scroll.current.hidden) setHidden(next.hidden);
        scroll.current = next;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const open = () => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    dialog
      .querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: "center" });
  };
  const close = () => dialogRef.current?.close();
  const pressedOutside = useRef(false);
  const outside = (e: MouseEvent<HTMLDialogElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    );
  };

  return (
    <>
      <div
        className={cn(
          "sticky top-[calc(4rem+env(safe-area-inset-top))] z-40 border-b border-site-border/60 bg-site-bg/90 backdrop-blur-xl transition-[translate,opacity] duration-200 motion-reduce:transition-none xl:hidden dark:border-white/5",
          hidden &&
            "-translate-y-full opacity-0 focus-within:translate-y-0 focus-within:opacity-100",
        )}
      >
        <Container className="flex h-11 items-center gap-3 px-5 sm:px-8">
          <button
            ref={buttonRef}
            type="button"
            onClick={open}
            aria-haspopup="dialog"
            aria-controls={dialogId}
            className={cn(
              "-ml-2 inline-flex h-11 shrink-0 items-center gap-2 rounded-md px-2 text-sm font-medium text-site-text transition-colors hover:text-site-accent-text",
              focusRing,
            )}
          >
            <HamburgerMenuIcon aria-hidden className="size-4" />
            Outline
          </button>
          <span aria-hidden className="h-4 w-px bg-site-border" />
          <p className="min-w-0 flex-1 truncate text-sm text-site-text-secondary">
            <span className="font-mono text-xs text-site-text-tertiary">
              {number}
            </span>{" "}
            {title}
          </p>
          <p className="shrink-0 font-mono text-xs text-site-text-tertiary">
            {index === 0 ? (
              "Optional"
            ) : (
              <>
                <span className="hidden sm:inline">Lesson </span>
                {index}
                <span className="sm:hidden">/</span>
                <span className="hidden sm:inline"> of </span>
                {total}
              </>
            )}
          </p>
        </Container>
      </div>

      {/* Native modal dialog: focus moves in and stays, Esc closes. */}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events -- backdrop clicks only; Esc is the keyboard way out, built into <dialog> */}
      <dialog
        ref={dialogRef}
        id={dialogId}
        aria-label="Course outline"
        data-sheet
        onClose={() => buttonRef.current?.focus()}
        onMouseDown={(e) => {
          pressedOutside.current = outside(e);
        }}
        onClick={(e) => {
          // Backdrop: pressed and released outside the panel, so a text
          // selection or a scrollbar drag that ends on the edge doesn't count.
          // Following a link inside closes it too.
          if (
            (pressedOutside.current && outside(e)) ||
            (e.target as Element).closest("a")
          ) {
            close();
          }
        }}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(22rem,calc(100vw-3rem))] max-w-none overflow-y-auto border-r border-site-border bg-site-bg p-0 text-site-text backdrop:bg-black/50 open:duration-200 open:animate-in open:slide-in-from-left motion-reduce:open:animate-none dark:border-white/8"
      >
        <div className="min-h-full px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          {/* Sticky: the drawer opens scrolled to the current lesson. */}
          <div className="sticky top-0 z-10 -mx-5 mb-4 flex justify-end bg-site-bg px-5 pt-[calc(1rem+env(safe-area-inset-top))]">
            <button
              type="button"
              onClick={close}
              aria-label="Close outline"
              className={cn(
                "-mr-2 inline-flex size-11 items-center justify-center rounded-md text-site-text-secondary transition-colors hover:text-site-text",
                focusRing,
              )}
            >
              <Cross2Icon aria-hidden className="size-4" />
            </button>
          </div>
          <CourseOutline {...outline} inDialog />
        </div>
      </dialog>
    </>
  );
}
