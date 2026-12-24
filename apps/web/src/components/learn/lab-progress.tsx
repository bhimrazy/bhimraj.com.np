"use client";

import { ArrowRightIcon } from "@radix-ui/react-icons";
import Link from "next/link";
import { problemMessage } from "@/components/resources/learning-db";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCourseProgress } from "./lesson-provider";
import { lessonState } from "./progress";
import { StatusMarker } from "./status-marker";

/** How far through a lab they are. `ids`: its lessons, in order. */
export function useLabProgress(ids: string[], minutes: number) {
  const { status, items } = useCourseProgress();
  const done = ids.map((id) => lessonState(items, id) === "done");
  const count = done.filter(Boolean).length;
  /** The first lesson not done; -1 when all are. */
  const next = done.indexOf(false);
  const action = () => {
    if (count === 0) return "Start lesson 1";
    if (next < 0) return "Start again";
    return `Continue: Lesson ${next + 1}`;
  };
  const line = () => {
    if (status !== "loading" && status !== "ready")
      return problemMessage(status, "This browser isn't saving progress.");
    if (count > 0) return `${count} of ${ids.length} lessons done`;
    return `Free · ${ids.length} lessons · about ${minutes} minutes`;
  };
  return { done, count, next, action: action(), line: line() };
}

/** On the list of courses: where to go on, and how far along they are. */
export function LabStart({
  href,
  ids,
  minutes,
}: {
  href: string;
  ids: string[];
  minutes: number;
}) {
  const { count, next, action, line } = useLabProgress(ids, minutes);
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
      <Link
        href={count > 0 && next >= 0 ? `${href}#${ids[next]}` : href}
        className={cn(
          buttonVariants({ variant: "accent" }),
          "h-12 px-6 text-base sm:min-w-56",
        )}
      >
        {count > 0 ? action : "Start building"}
        <ArrowRightIcon aria-hidden />
      </Link>
      <p className="font-mono text-xs text-site-text-tertiary">{line}</p>
    </div>
  );
}

/** A lesson's number, or a tick. */
export function LessonMark({ id, n }: { id: string; n: number }) {
  const { items } = useCourseProgress();
  const done = lessonState(items, id) === "done";
  return (
    <span className="mt-1 flex size-5 shrink-0 items-center justify-center font-mono text-sm text-site-accent-text">
      {done ? <StatusMarker state="done" className="size-5" /> : n}
      {done && <span className="sr-only">{n}, done</span>}
    </span>
  );
}

/** Opens a lesson. The one to do next stands out. */
export function LessonLink({
  id,
  name,
  ids,
}: {
  id: string;
  name: string;
  ids: string[];
}) {
  const { count, next, done } = useLabProgress(ids, 0);
  const at = ids.indexOf(id);
  const main = count > 0 && at === next;
  return (
    <a
      href={`#${id}`}
      className={buttonVariants({
        variant: main ? "accent" : "outline-strong",
        size: "touch-sm",
      })}
    >
      {done[at] ? "Open again" : main ? "Continue" : "Try it"}
      <span className="sr-only">: {name}</span>
    </a>
  );
}
