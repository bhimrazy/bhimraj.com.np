"use client";

import { CheckIcon, ExternalLinkIcon } from "@radix-ui/react-icons";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { focusRing } from "@/components/surface";
import { capture } from "@/lib/analytics";
import { formatDuration, formatHours, formatTimestamp } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BackupControls } from "./backup-controls";
import {
  type CourseProgress,
  problemMessage,
  readCourse,
  requestPersistence,
  saveLecture,
  type StorageProblem,
  storageProblem,
  subscribe,
} from "./learning-db";
import type { MaterialLink } from "./materials";
import { type PlaybackEvent, YouTubePlayer } from "./youtube-player";

export type ClassroomLecture = {
  id: string;
  title: string;
  speakers: string | null;
  durationSec: number;
  /** False when the channel only allows playback on YouTube. */
  embeddable: boolean;
  /** Slides, readings and labs the course publishes for this lecture. */
  materials: MaterialLink[];
};

/** Counted as watched past this share of the video (end credits, Q&A tails). */
const DONE_AT = 0.9;

type Loaded = CourseProgress & {
  status: "loading" | "ready" | StorageProblem;
};

function useCourseProgress(course: string): [Loaded, (error: unknown) => void] {
  const [progress, setProgress] = useState<Loaded>({
    status: "loading",
    lectures: {},
    state: null,
  });
  useEffect(() => {
    let live = true;
    const load = () =>
      readCourse(course)
        .then((p) => live && setProgress({ ...p, status: "ready" }))
        .catch(
          (error: unknown) =>
            live &&
            setProgress((p) => ({ ...p, status: storageProblem(error) })),
        );
    load();
    const unsubscribe = subscribe(load);
    return () => {
      live = false;
      unsubscribe();
    };
  }, [course]);
  // A failed write can be the first sign that the page is stale or blocked.
  const report = useCallback((error: unknown) => {
    const problem = storageProblem(error);
    if (problem !== "unavailable") {
      setProgress((p) => ({ ...p, status: problem }));
    }
  }, []);
  return [progress, report];
}

/** Where to start a lecture: its saved spot, unless barely begun or nearly over. */
function resumeAt(
  saved: CourseProgress["lectures"][string] | undefined,
  durationSec: number,
) {
  if (!saved || saved.done) return 0;
  return saved.positionSec > 15 && saved.positionSec < durationSec - 30
    ? saved.positionSec
    : 0;
}

export function CourseClassroom({
  course,
  lectures,
}: {
  course: string;
  lectures: ClassroomLecture[];
}) {
  const [progress, report] = useCourseProgress(course);
  const [current, setCurrent] = useState<string | null>(null);
  const playerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const [message, setMessage] = useState("");
  const asked = useRef(false);
  /**
   * Lectures auto-completed this visit. Each completes once, so the event
   * fires once even when storage is off, and an untick isn't undone by the
   * next save.
   */
  const autoDone = useRef(new Set<string>());
  // The lecture last opened on YouTube, and the one to ask about once the
  // visitor is back on this page.
  const openedOnYouTube = useRef<OpenedLecture | null>(null);
  const [returnedFrom, setReturnedFrom] = useState<string | null>(null);

  const indexOf = useCallback(
    (id: string) => lectures.findIndex((l) => l.id === id),
    [lectures],
  );

  // Open on the lecture in the URL, else where the visitor left off, else
  // the first one not yet watched.
  useEffect(() => {
    if (current || progress.status === "loading") return;
    const fromUrl = new URLSearchParams(window.location.search).get("v");
    const last = progress.state?.lastVideo;
    const pick =
      (fromUrl && indexOf(fromUrl) >= 0 && fromUrl) ||
      (last && indexOf(last) >= 0 && last) ||
      lectures.find((l) => !progress.lectures[l.id]?.done)?.id ||
      lectures[0]?.id;
    if (pick) setCurrent(pick);
  }, [current, progress, lectures, indexOf]);

  // On wide screens the list scrolls inside its column; keep the current
  // lecture in view there. Sets scrollTop, so the page itself never moves.
  useEffect(() => {
    if (!current) return;
    const list = listRef.current;
    const item = list
      ?.querySelector("[aria-current]")
      ?.closest<HTMLElement>("li");
    if (!list || !item || list.scrollHeight <= list.clientHeight) return;
    const top = item.offsetTop;
    const bottom = top + item.offsetHeight;
    if (top < list.scrollTop || bottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = top - list.clientHeight / 3;
    }
  }, [current]);

  useEffect(() => {
    const back = () => {
      const opened = openedOnYouTube.current;
      if (document.visibilityState !== "visible" || !opened) return;
      // Too soon to have watched it: keep waiting for a later return. Time is
      // the only signal; YouTube's opener policy cuts our popup handle.
      if (Date.now() - opened.at < opened.waitMs) return;
      openedOnYouTube.current = null;
      setReturnedFrom(opened.id);
    };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("focus", back);
    return () => {
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("focus", back);
    };
  }, []);

  const select = (id: string, scroll: boolean) => {
    setCurrent(id);
    setReturnedFrom(null);
    const url = new URL(window.location.href);
    url.searchParams.set("v", id);
    window.history.replaceState(null, "", url);
    if (scroll && window.matchMedia("(max-width: 1023px)").matches) {
      playerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  /** Resolves to false when storage refused the write. */
  const save = async (input: Parameters<typeof saveLecture>[0]) => {
    try {
      const first = await saveLecture(input);
      if (first) capture("course_started", { course });
      if (!asked.current) {
        asked.current = true;
        requestPersistence();
      }
      return true;
    } catch (error) {
      // Storage refused (private mode, quota): playback still works.
      report(error);
      return false;
    }
  };

  const onPlayback = (event: PlaybackEvent) => {
    const lecture = lectures[indexOf(event.video)];
    if (!lecture) return;
    const durationSec = event.durationSec || lecture.durationSec;
    const reached =
      event.kind === "end" || event.positionSec >= durationSec * DONE_AT;
    const completes =
      reached &&
      !autoDone.current.has(event.video) &&
      !progress.lectures[event.video]?.done;
    if (reached) autoDone.current.add(event.video);
    if (completes) capture("lecture_completed", { course, video: event.video });
    void save({
      course,
      video: event.video,
      positionSec: event.kind === "end" ? 0 : event.positionSec,
      durationSec,
      done: completes ? true : undefined,
    });
  };

  const toggleDone = (lecture: ClassroomLecture) => {
    const saved = progress.lectures[lecture.id];
    // An untick should stick for this visit, not be re-ticked at 90%.
    autoDone.current.add(lecture.id);
    setReturnedFrom(null);
    return save({
      course,
      video: lecture.id,
      positionSec: 0, // ignored for ticks: the stored position is kept
      durationSec: lecture.durationSec,
      done: !saved?.done,
      played: false,
    });
  };

  const watched = lectures.filter((l) => progress.lectures[l.id]?.done);
  const leftSec = lectures
    .filter((l) => !progress.lectures[l.id]?.done)
    .reduce((sum, l) => sum + l.durationSec, 0);
  const lecture = current ? lectures[indexOf(current)] : undefined;
  const lectureIndex = lecture ? indexOf(lecture.id) : -1;
  const last = progress.state?.lastVideo;
  const lastLecture = last ? lectures[indexOf(last)] : undefined;
  const problem =
    progress.status === "loading" || progress.status === "ready"
      ? null
      : progress.status;
  const storageOff = problem !== null;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_400px]">
      <div
        ref={playerRef}
        className="scroll-mt-6 lg:sticky lg:top-24 lg:self-start"
      >
        {lecture ? (
          <>
            {lecture.embeddable ? (
              <YouTubePlayer
                video={lecture.id}
                title={lecture.title}
                startSec={resumeAt(
                  progress.lectures[lecture.id],
                  lecture.durationSec,
                )}
                onPlayback={onPlayback}
                onStart={(video) =>
                  capture("lecture_played", {
                    course,
                    video,
                    index: indexOf(video) + 1,
                    embedded: true,
                  })
                }
                endCard={(replay) => {
                  const next = lectures[lectureIndex + 1];
                  return (
                    <div className="max-w-sm text-center">
                      <p className="font-mono text-xs text-site-accent-text">
                        Lecture finished
                      </p>
                      {next ? (
                        <button
                          type="button"
                          onClick={() => select(next.id, false)}
                          className={cn(
                            "mt-3 rounded-lg bg-site-accent px-4 py-2 text-sm font-semibold text-site-on-accent transition-colors hover:bg-site-accent/85",
                            focusRing,
                          )}
                        >
                          Next: {String(lectureIndex + 2).padStart(2, "0")}.{" "}
                          {next.title}
                        </button>
                      ) : (
                        <p className="mt-2 text-sm text-site-text">
                          That was the last lecture.
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={replay}
                        className={cn(
                          "mt-3 block w-full rounded-sm text-xs text-site-text-secondary underline-offset-4 hover:text-site-text hover:underline",
                          focusRing,
                        )}
                      >
                        Watch again
                      </button>
                    </div>
                  );
                }}
              />
            ) : (
              <ExternalLecture
                lecture={lecture}
                startSec={resumeAt(
                  progress.lectures[lecture.id],
                  lecture.durationSec,
                )}
                onOpen={() => {
                  openedOnYouTube.current = opened(
                    lecture,
                    progress.lectures[lecture.id]?.positionSec ?? 0,
                  );
                  capture("lecture_played", {
                    course,
                    video: lecture.id,
                    index: lectureIndex + 1,
                    embedded: false,
                  });
                  // Counts as played for "Continue"; the position stays put.
                  void save({
                    course,
                    video: lecture.id,
                    positionSec:
                      progress.lectures[lecture.id]?.positionSec ?? 0,
                    durationSec: lecture.durationSec,
                  });
                }}
                prompt={
                  returnedFrom === lecture.id &&
                  !storageOff &&
                  !progress.lectures[lecture.id]?.done ? (
                    <ReturnPrompt
                      title={lecture.title}
                      hasNext={lectureIndex + 1 < lectures.length}
                      onDone={async () => {
                        const next = lectures[lectureIndex + 1];
                        if ((await toggleDone(lecture)) && next) {
                          select(next.id, false);
                        }
                      }}
                      onDismiss={() => setReturnedFrom(null)}
                    />
                  ) : null
                }
              />
            )}
            <div className="mt-4 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
              <div className="min-w-0">
                <p className="font-mono text-xs text-site-text-tertiary">
                  {String(lectureIndex + 1).padStart(2, "0")} of{" "}
                  {lectures.length} · {formatDuration(lecture.durationSec)}
                </p>
                <h2 className="mt-1 font-display text-xl leading-snug font-semibold tracking-tight text-pretty text-site-text">
                  {lecture.title}
                </h2>
                {lecture.speakers && (
                  <p className="mt-1 text-sm text-site-text-secondary">
                    {lecture.speakers}
                  </p>
                )}
                {lecture.materials.length > 0 && (
                  <ul
                    aria-label="Lecture materials"
                    className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm"
                  >
                    {lecture.materials.map((m) => (
                      <li key={m.url}>
                        <a
                          href={m.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={cn(
                            "inline-flex items-center gap-1 rounded-sm font-medium text-site-accent-text transition-colors hover:text-site-text dark:hover:text-site-accent-hover",
                            focusRing,
                          )}
                        >
                          {m.label}
                          <ExternalLinkIcon aria-hidden className="size-3" />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={storageOff}
                  aria-pressed={Boolean(progress.lectures[lecture.id]?.done)}
                  onClick={() => toggleDone(lecture)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-lg border border-site-border px-3 text-sm font-medium transition-colors disabled:opacity-50 dark:border-white/8",
                    focusRing,
                    progress.lectures[lecture.id]?.done
                      ? "bg-site-accent-subtle text-site-accent-text"
                      : "text-site-text-secondary hover:text-site-text",
                  )}
                >
                  <CheckIcon aria-hidden className="size-4" />
                  {progress.lectures[lecture.id]?.done
                    ? "Watched"
                    : "Mark as watched"}
                </button>
                <a
                  href={`https://www.youtube.com/watch?v=${lecture.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (!lecture.embeddable && !inBackground(e)) {
                      openedOnYouTube.current = opened(lecture, 0);
                    }
                  }}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm text-site-text-secondary transition-colors hover:text-site-text",
                    focusRing,
                  )}
                >
                  YouTube
                  <ExternalLinkIcon aria-hidden className="size-3.5" />
                </a>
              </div>
            </div>
          </>
        ) : (
          <div className="aspect-video animate-pulse rounded-2xl border border-site-border bg-site-card dark:border-white/8" />
        )}
      </div>

      {/* Wide screens: the player sets the row height and the list scrolls
          within it, so a long course doesn't leave a gap under the player. */}
      <div className="lg:relative">
        <div className="lg:absolute lg:inset-0 lg:flex lg:flex-col">
          <div className="mb-4">
            <div className="flex items-baseline justify-between gap-3 font-mono text-xs">
              <span className="text-site-text-secondary">
                {watched.length} of {lectures.length} watched
              </span>
              <span className="text-site-text-tertiary">
                {leftSec > 0 ? `${formatHours(leftSec)} left` : "All watched"}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Lectures watched"
              aria-valuemin={0}
              aria-valuemax={lectures.length}
              aria-valuenow={watched.length}
              className="mt-2 h-1.5 overflow-hidden rounded-full bg-site-bg-tertiary"
            >
              <div
                className="h-full rounded-full bg-site-accent transition-[width] duration-500"
                style={{
                  width: `${(watched.length / lectures.length) * 100}%`,
                }}
              />
            </div>
            {lastLecture && lastLecture.id !== current && (
              <button
                type="button"
                onClick={() => select(lastLecture.id, true)}
                className={cn(
                  "mt-3 w-full rounded-lg border border-site-accent/30 bg-site-accent-subtle px-3 py-2 text-left text-sm text-site-accent-text transition-colors hover:border-site-accent/60",
                  focusRing,
                )}
              >
                Continue: {String(indexOf(lastLecture.id) + 1).padStart(2, "0")}
                . {lastLecture.title}
                {resumeAt(
                  progress.lectures[lastLecture.id],
                  lastLecture.durationSec,
                ) > 0 &&
                  ` at ${formatTimestamp(progress.lectures[lastLecture.id]?.positionSec ?? 0)}`}
              </button>
            )}
          </div>

          <ol
            ref={listRef}
            className="relative flex flex-col gap-1 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain"
          >
            {lectures.map((l, i) => {
              const saved = progress.lectures[l.id];
              const isCurrent = l.id === current;
              const partial =
                saved && !saved.done && saved.positionSec > 0
                  ? Math.min(1, saved.positionSec / l.durationSec)
                  : 0;
              return (
                <li
                  key={l.id}
                  className={cn(
                    "relative flex items-start gap-2 rounded-xl p-2 transition-colors",
                    isCurrent
                      ? "bg-site-accent-subtle"
                      : "hover:bg-site-bg-secondary",
                  )}
                >
                  <button
                    type="button"
                    disabled={storageOff}
                    aria-pressed={Boolean(saved?.done)}
                    aria-label={`Mark "${l.title}" as watched`}
                    onClick={() => toggleDone(l)}
                    className={cn(
                      "relative z-10 mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors after:absolute after:-inset-2 disabled:opacity-50",
                      focusRing,
                      saved?.done
                        ? "border-site-accent bg-site-accent text-site-on-accent"
                        : "border-site-border-hover text-transparent hover:border-site-accent",
                    )}
                  >
                    <CheckIcon aria-hidden className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-current={isCurrent ? "true" : undefined}
                    onClick={() => select(l.id, true)}
                    // The pseudo-element makes the whole row the tap area; the
                    // watched toggle sits above it (z-10).
                    className={cn(
                      "min-w-0 flex-1 rounded-md text-left after:absolute after:inset-0 after:rounded-xl",
                      focusRing,
                    )}
                  >
                    <span className="flex items-baseline gap-2">
                      <span
                        className={cn(
                          "font-mono text-xs",
                          isCurrent
                            ? "text-site-text-secondary"
                            : "text-site-text-tertiary",
                        )}
                      >
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span
                        className={cn(
                          "text-sm leading-snug text-pretty",
                          isCurrent
                            ? "font-medium text-site-text"
                            : saved?.done
                              ? "text-site-text-tertiary"
                              : "text-site-text-secondary",
                        )}
                      >
                        {l.title}
                      </span>
                    </span>
                    {l.speakers && (
                      <span
                        className={cn(
                          "mt-0.5 block pl-7 text-xs",
                          isCurrent
                            ? "text-site-text-secondary"
                            : "text-site-text-tertiary",
                        )}
                      >
                        {l.speakers}
                      </span>
                    )}
                    {partial > 0 && (
                      <span
                        aria-hidden
                        className="mt-1.5 ml-7 block h-0.5 overflow-hidden rounded-full bg-site-bg-tertiary"
                      >
                        <span
                          className="block h-full bg-site-accent/70"
                          style={{ width: `${partial * 100}%` }}
                        />
                      </span>
                    )}
                  </button>
                  <span
                    className={cn(
                      "mt-0.5 flex shrink-0 items-center gap-1 font-mono text-xs",
                      isCurrent
                        ? "text-site-text-secondary"
                        : "text-site-text-tertiary",
                    )}
                  >
                    {!l.embeddable && (
                      <>
                        <ExternalLinkIcon aria-hidden className="size-3" />
                        <span className="sr-only">Plays on YouTube,</span>
                      </>
                    )}
                    {formatDuration(l.durationSec)}
                  </span>
                </li>
              );
            })}
          </ol>

          <BackupControls
            course={course}
            disabled={storageOff}
            onMessage={setMessage}
          />
          <p
            aria-live="polite"
            className="mt-2 text-xs text-site-text-secondary"
          >
            {problem
              ? problemMessage(
                  problem,
                  "This browser isn't letting the page save progress (private browsing can do this), so checkmarks are off.",
                )
              : message}
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * For lectures the channel won't let other sites embed: the thumbnail and a
 * link out, with a note on ticking it off here. `prompt` takes the note's
 * place once the visitor is back from YouTube.
 */
function ExternalLecture({
  lecture,
  startSec,
  onOpen,
  prompt,
}: {
  lecture: ClassroomLecture;
  startSec: number;
  /** Not called for a link opened in a background tab. */
  onOpen: () => void;
  prompt: ReactNode;
}) {
  const href = `https://www.youtube.com/watch?v=${lecture.id}${
    startSec > 0 ? `&t=${Math.floor(startSec)}s` : ""
  }`;
  return (
    <div>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => {
          if (inBackground(e)) return;
          // On desktop, a window beside the page keeps the checklist in
          // view; elsewhere (or if it's blocked) the link opens a tab.
          onOpen();
          if (
            window.matchMedia("(min-width: 1024px) and (pointer: fine)").matches
          ) {
            const width = Math.round(window.screen.availWidth * 0.6);
            const height = Math.round(window.screen.availHeight * 0.8);
            const popup = window.open(
              href,
              "lecture",
              `popup,width=${width},height=${height},left=0,top=0`,
            );
            if (popup) {
              popup.opener = null;
              e.preventDefault();
            }
          }
        }}
        className={cn(
          "group relative block aspect-video overflow-hidden rounded-2xl border border-site-border bg-black dark:border-white/8",
          focusRing,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own thumbnail CDN; next/image adds nothing with images unoptimized */}
        <img
          src={`https://i.ytimg.com/vi/${lecture.id}/hqdefault.jpg`}
          alt=""
          className="size-full object-cover opacity-70 transition-opacity group-hover:opacity-90"
        />
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex items-center gap-2 rounded-full bg-site-accent px-5 py-2.5 text-sm font-semibold text-site-on-accent shadow-lg">
            Watch on YouTube
            <ExternalLinkIcon aria-hidden className="size-4" />
            <span className="sr-only">
              : {lecture.title} (opens in a new window)
            </span>
          </span>
        </span>
      </a>
      {/* Mounted before the prompt arrives, so screen readers announce it. */}
      <div role="status">
        {prompt ?? (
          <p className="mt-2 text-xs text-site-text-tertiary">
            The channel only allows this lecture to play on YouTube, so it opens
            there. Tick it off here when you&apos;ve watched it.
          </p>
        )}
      </div>
    </div>
  );
}

type OpenedLecture = { id: string; at: number; waitMs: number };

/**
 * How long to wait before asking: 40% of what's left of the lecture (enough
 * at 2x speed), and never under two minutes, so a glance back doesn't count.
 */
function opened(lecture: ClassroomLecture, fromSec: number): OpenedLecture {
  const leftMs = Math.max(0, lecture.durationSec - fromSec) * 1000;
  return {
    id: lecture.id,
    at: Date.now(),
    waitMs: Math.max(2 * 60_000, leftMs * 0.4),
  };
}

/** Cmd/Ctrl/Shift-click opens the link without leaving this page. */
function inBackground(e: {
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
}) {
  return e.metaKey || e.ctrlKey || e.shiftKey;
}

/** Shown when the visitor returns from watching a lecture on YouTube. */
function ReturnPrompt({
  title,
  hasNext,
  onDone,
  onDismiss,
}: {
  title: string;
  hasNext: boolean;
  onDone: () => void | Promise<void>;
  onDismiss: () => void;
}) {
  const button =
    "inline-flex h-8 items-center rounded-lg px-3 text-sm font-medium transition-colors pointer-coarse:h-11";
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
      <p className="min-w-0 text-sm text-site-text">
        Finished &ldquo;{title}&rdquo;?
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onDone}
          className={cn(
            button,
            "bg-site-accent font-semibold text-site-on-accent hover:bg-site-accent-hover",
            focusRing,
          )}
        >
          {hasNext ? "Yes, next lecture" : "Yes, mark watched"}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className={cn(
            button,
            "text-site-text-secondary hover:text-site-text",
            focusRing,
          )}
        >
          Not yet
        </button>
      </div>
    </div>
  );
}
