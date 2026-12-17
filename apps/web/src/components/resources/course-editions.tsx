"use client";

import {
  type MouseEvent,
  type ReactNode,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { Container } from "@/components/container";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";
import { type ClassroomLecture, CourseClassroom } from "./course-classroom";
import { progressElsewhere, selectEdition } from "./editions";
import { readCourse, subscribe as subscribeProgress } from "./learning-db";
import type { MaterialLink } from "./materials";

/** What the header needs of an edition. */
export type EditionSummary = {
  id: string;
  term?: string;
  url: string;
  playlistUrl: string | null;
  /** Has a playlist, so the page can show it; otherwise it links out. */
  playable: boolean;
  lectureIds: string[];
};

/** What the lecture section needs of an edition. */
export type EditionBody = {
  id: string;
  playable: boolean;
  playlistUrl: string | null;
  lectures: ClassroomLecture[];
  /** Course-wide materials of this edition. */
  general: MaterialLink[];
};

// `?term=` is read from the URL rather than `useSearchParams`, which would
// need a Suspense boundary and drop these parts from the prerendered HTML.
// The server and the first client render show the default edition.
const TERM_CHANGE = "edition-change";

function subscribeTerm(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(TERM_CHANGE, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(TERM_CHANGE, onChange);
  };
}

const readTerm = () => new URLSearchParams(window.location.search).get("term");

function useTermParam(): string | null {
  return useSyncExternalStore(subscribeTerm, readTerm, () => null);
}

/** Switches edition in place; a modified click opens the link as usual. */
function followTerm(e: MouseEvent<HTMLAnchorElement>) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
    return;
  }
  e.preventDefault();
  window.history.pushState(null, "", e.currentTarget.href);
  window.dispatchEvent(new Event(TERM_CHANGE));
}

const termHref = (id: string) => `?term=${encodeURIComponent(id)}`;

/** Watched lectures and the last one played, or null until loaded. */
function useProgress(
  course: string,
): { lastVideo: string | null; done: Set<string> } | null {
  const [progress, setProgress] = useState<{
    lastVideo: string | null;
    done: Set<string>;
  } | null>(null);
  useEffect(() => {
    let live = true;
    const load = () =>
      readCourse(course)
        .then(
          (p) =>
            live &&
            setProgress({
              lastVideo: p.state?.lastVideo ?? null,
              done: new Set(
                Object.values(p.lectures)
                  .filter((l) => l.done)
                  .map((l) => l.video),
              ),
            }),
        )
        // No IndexedDB: no counts and no nudge.
        .catch(() => {});
    load();
    const unsubscribe = subscribeProgress(load);
    return () => {
      live = false;
      unsubscribe();
    };
  }, [course]);
  return progress;
}

const lectureCount = (n: number) => `${n} ${n === 1 ? "lecture" : "lectures"}`;

/**
 * The selected edition's links, the switcher when there is more than one
 * edition, and a pointer to the edition the visitor was last watching.
 */
export function EditionHeader({
  course,
  editions,
}: {
  course: string;
  editions: EditionSummary[];
}) {
  const term = useTermParam();
  const edition = selectEdition(editions, term);
  const progress = useProgress(course);
  const many = editions.length > 1;
  // Only when the visitor hasn't picked a term: switching back to the
  // default on purpose shouldn't bring the nudge back.
  const elsewhere =
    many && progress && !editions.some((e) => e.id === term && e.playable)
      ? progressElsewhere(editions, edition.id, progress)
      : null;

  return (
    <>
      <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <li>
          <OutLink href={edition.url}>Course site</OutLink>
        </li>
        {edition.playlistUrl && (
          <li>
            <OutLink href={edition.playlistUrl}>Playlist on YouTube</OutLink>
          </li>
        )}
      </ul>

      {many && (
        <nav
          id="editions"
          aria-label="Edition"
          className="mt-7 flex scroll-mt-24 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4"
        >
          <span
            aria-hidden
            className="font-mono text-2xs tracking-widest text-site-text-tertiary uppercase"
          >
            Edition
          </span>
          {/* Relative so the options' sr-only text is clipped by the
              scroller instead of widening the page. */}
          <ul className="relative -mx-4 flex [scrollbar-width:none] gap-1 overflow-x-auto border-y border-site-border bg-site-bg-secondary px-4 py-1 sm:mx-0 sm:max-w-full sm:rounded-xl sm:border sm:p-1">
            {editions.map((e) => {
              const watched = progress
                ? e.lectureIds.filter((id) => progress.done.has(id)).length
                : 0;
              return (
                <li key={e.id} className="shrink-0">
                  <EditionOption
                    edition={e}
                    active={e.id === edition.id}
                    watched={watched}
                  />
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      {elsewhere && (
        <p className="mt-4 flex flex-wrap items-baseline gap-x-2 text-sm text-site-text-secondary">
          <span>
            {elsewhere.watched > 0
              ? `You've watched ${lectureCount(elsewhere.watched)} of ${elsewhere.edition.term}.`
              : `You left off in ${elsewhere.edition.term}.`}
          </span>
          <a
            href={termHref(elsewhere.edition.id)}
            onClick={followTerm}
            className={cn(
              "-my-3 rounded-sm py-3 font-medium text-site-accent-text transition-colors hover:text-site-text dark:hover:text-site-accent-hover",
              focusRing,
            )}
          >
            Switch to {elsewhere.edition.term} <span aria-hidden>→</span>
          </a>
        </p>
      )}
    </>
  );
}

function EditionOption({
  edition,
  active,
  watched,
}: {
  edition: EditionSummary;
  active: boolean;
  watched: number;
}) {
  const option =
    "flex min-h-12 flex-col justify-center rounded-lg px-3.5 py-1.5 whitespace-nowrap transition-colors";
  const termClass = "font-display text-sm font-semibold text-site-text";
  const detailClass = "font-mono text-2xs text-site-text-tertiary";

  if (!edition.playable) {
    const host = new URL(edition.url).hostname;
    const where =
      host === "youtube.com" || host.endsWith(".youtube.com")
        ? "on YouTube"
        : "on the course site";
    return (
      <a
        href={edition.url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(option, "hover:bg-site-bg-tertiary", focusRing)}
      >
        <span className={termClass}>
          {edition.term} <span aria-hidden>↗</span>
        </span>
        <span className="sr-only">, opens in a new tab</span>
        <span className={detailClass}>{where}</span>
      </a>
    );
  }

  const count = edition.lectureIds.length;
  return (
    <a
      href={termHref(edition.id)}
      onClick={followTerm}
      aria-current={active ? "page" : undefined}
      className={cn(
        option,
        focusRing,
        active
          ? "bg-site-card shadow-xs ring-1 ring-site-border-hover"
          : "hover:bg-site-bg-tertiary",
      )}
    >
      <span className={cn(termClass, "flex items-center gap-1.5")}>
        {edition.term}
        {watched > 0 && (
          <span
            aria-hidden
            className="size-1.5 rounded-full bg-site-accent sm:hidden"
          />
        )}
      </span>
      <span className={detailClass}>
        {count > 0 ? lectureCount(count) : "not synced yet"}
        {watched > 0 && (
          // Phones show the dot by the term instead.
          <span className="max-sm:sr-only">
            {" · "}
            <span className="text-site-accent-text">{watched} watched</span>
          </span>
        )}
      </span>
    </a>
  );
}

/** Text that differs between editions, such as who taught each one. */
export function EditionText({
  editions,
  className,
}: {
  editions: { id: string; playable: boolean; text: string }[];
  className?: string;
}) {
  const edition = selectEdition(editions, useTermParam());
  return edition.text ? <p className={className}>{edition.text}</p> : null;
}

/** The selected edition's lectures, then its course-wide materials. */
export function EditionLectures({
  course,
  editions,
}: {
  course: string;
  editions: EditionBody[];
}) {
  const edition = selectEdition(editions, useTermParam());
  return (
    <>
      {edition.lectures.length > 0 ? (
        <section aria-label="Lectures" data-no-chat-launcher className="pb-16">
          <Container className="px-4 sm:px-8">
            {/* Keyed so a switch starts fresh: the open lecture and
                "Continue" belong to one edition. */}
            <CourseClassroom
              key={edition.id}
              course={course}
              lectures={edition.lectures}
            />
          </Container>
        </section>
      ) : (
        edition.playlistUrl && (
          <Container className="px-4 pb-16 sm:px-8">
            <p className="max-w-3xl text-sm text-site-text-secondary">
              The lecture list appears after the next sync. Until then, the{" "}
              <OutLink href={edition.playlistUrl}>
                playlist is on YouTube
              </OutLink>
              .
            </p>
          </Container>
        )
      )}

      {edition.general.length > 0 && (
        <Container className="px-4 pb-16 sm:px-8">
          <section aria-labelledby="materials-heading" className="max-w-3xl">
            <h2
              id="materials-heading"
              className="font-display text-2xl font-semibold tracking-tight text-site-text"
            >
              Course materials
            </h2>
            <p className="mt-2 text-sm text-site-text-secondary">
              Published by the course. These open on its own site.
            </p>
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {edition.general.map((m) => (
                <li key={m.url}>
                  <OutLink href={m.url}>{m.label}</OutLink>
                </li>
              ))}
            </ul>
          </section>
        </Container>
      )}
    </>
  );
}

function OutLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center gap-1 rounded-sm font-medium text-site-accent-text transition-colors hover:text-site-text dark:hover:text-site-accent-hover",
        focusRing,
      )}
    >
      {children}
      <span aria-hidden>↗</span>
    </a>
  );
}
