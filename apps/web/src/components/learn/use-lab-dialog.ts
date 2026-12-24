"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { stepInUrl } from "@/lib/lab/address";
import type { LabDialog } from "./lab-dialog";
import { lab } from "./robotics";
import { loadBench } from "./use-bench";

const stepInAddress = () => stepInUrl(location.href, lab.steps);
const cleanAddress = () =>
  history.replaceState(null, "", location.pathname + location.search);

/**
 * The open lesson lives in the address: Back closes the lab on a phone, a
 * reload keeps it, and a plain link can open any lesson.
 */
export function useLabDialog() {
  const [opened, setOpened] = useState<{
    step: number;
    Dialog: typeof LabDialog;
  } | null>(null);
  const [status, setStatus] = useState<"idle" | "opening" | "failed">("idle");
  /** Whether Back leads to this page without the lab. */
  const backCloses = useRef(false);

  // The component is kept in state, not in `lazy`: a failed download can be
  // tried again, and nothing delays the dialog once it has loaded.
  const follow = useCallback(async () => {
    const step = stepInAddress();
    if (step === null) {
      setOpened(null);
      return setStatus("idle");
    }
    setStatus("opening");
    // Alongside the dialog's code, not after it. The dialog reports a failure.
    loadBench().catch(() => {});
    try {
      const { LabDialog } = await import("./lab-dialog");
      if (stepInAddress() !== step) return;
      setOpened({ step, Dialog: LabDialog });
      setStatus("idle");
    } catch {
      setStatus("failed");
      cleanAddress();
    }
  }, []);

  useEffect(() => {
    follow();
    const moved = ({ oldURL }: HashChangeEvent) => {
      backCloses.current = stepInUrl(oldURL, lab.steps) === null;
      follow();
    };
    addEventListener("hashchange", moved);
    return () => {
      removeEventListener("hashchange", moved);
      // The router may keep this page to come back to; not with the lab open.
      setOpened(null);
    };
  }, [follow]);

  return {
    opened,
    status,
    open(step: number) {
      const hash = `#${lab.steps[step].id}`;
      // A second press while it loads must not add a second entry to go back through.
      if (stepInAddress() === null) {
        history.pushState(null, "", hash);
        backCloses.current = true;
      } else history.replaceState(null, "", hash);
      follow();
    },
    close() {
      setOpened(null);
      if (backCloses.current) history.back();
      else cleanAddress();
    },
    /** Closes onto a section of the page. */
    closeAt(section: string) {
      setOpened(null);
      history.replaceState(null, "", `#${section}`);
      // Once the page can scroll and take the focus again.
      requestAnimationFrame(() => {
        const heading = document.getElementById(section);
        heading?.scrollIntoView();
        heading?.focus({ preventScroll: true });
      });
    },
  };
}
