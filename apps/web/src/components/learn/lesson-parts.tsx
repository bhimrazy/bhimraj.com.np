import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ChevronLeftIcon,
} from "@radix-ui/react-icons";
import type { Lesson } from "content-collections";
import Link from "next/link";
import SubscribeForm from "@/components/blog/subscribe-form";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";
import { AiNote } from "./ai-label";
import { courseHref, lessonHref, type OutlineStage } from "./catalog";
import type { Course } from "./courses";
import { MarkDone, StageMilestone } from "./mark-done";
import { inlineCode } from "./practice/inline-code";
import { LessonTools } from "./practice/lesson-tools";

const kicker = "font-medium font-mono text-[11px] uppercase tracking-[1.5px]";

/** Marks pages of a course that isn't public yet, so screenshots can't pass for live. */
export function DraftNote({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        kicker,
        "inline-flex rounded-md border border-site-border-hover border-dashed px-2.5 py-1 text-site-text-secondary",
        className,
      )}
    >
      Draft · not listed yet
    </p>
  );
}

/** Where a lesson sits: its stage, its neighbours, and the stage after. */
export function locate(stages: OutlineStage[], slug: string) {
  const flat = stages.flatMap((stage) =>
    stage.lessons.map((lesson) => ({ stage, lesson })),
  );
  const i = flat.findIndex((e) => e.lesson.slug === slug);
  if (i < 0) return null;
  const { stage, lesson } = flat[i];
  return {
    stage,
    lesson,
    index: stage.lessons.indexOf(lesson) + 1,
    prev: flat[i - 1] ?? null,
    next: flat[i + 1] ?? null,
    /** The first stage after this one with nothing written yet. */
    upcoming:
      stages.find((s) => s.n > stage.n && s.planned && !s.optional) ?? null,
  };
}

type Place = NonNullable<ReturnType<typeof locate>>;

export function LessonHeader({
  course,
  lesson,
  place,
}: {
  course: Course;
  lesson: Lesson;
  place: Place;
}) {
  const draft = course.status === "draft" || lesson.status === "draft";
  return (
    <header className="mb-8">
      <div className="mx-auto max-w-measure">
        {/* The way back and the draft chip. At xl the sidebar has the way back, and the chip joins the stage line. */}
        <div className="-mt-3.5 mb-5 flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2 xl:hidden">
          <Link
            href={courseHref(course)}
            className={cn(
              kicker,
              "inline-flex min-h-11 items-center gap-1 rounded-sm text-site-text-secondary transition-colors hover:text-site-accent-text xl:hidden",
              focusRing,
            )}
          >
            <ChevronLeftIcon aria-hidden className="size-3.5" />
            Rust course
          </Link>
          {draft && <DraftNote />}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className={cn(kicker, "text-site-accent-text")}>
            Stage {place.stage.n} · {place.stage.title}
            <span className="text-site-text-tertiary">
              {" "}
              · Lesson {place.index} of {place.stage.lessons.length}
            </span>
          </p>
          {draft && <DraftNote className="hidden xl:inline-flex" />}
        </div>
        <h1 className="mt-4 text-balance font-bold font-display text-[2rem] text-site-text leading-[1.1] tracking-tight sm:text-5xl sm:leading-[1.05]">
          {lesson.title}
        </h1>
        <p className="mt-4 text-pretty text-lg text-site-text-secondary leading-relaxed">
          {lesson.summary}
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="font-mono text-site-text-tertiary text-xs">
            About {lesson.minutes} min
            <span aria-hidden> · </span>
            {place.stage.where === "local"
              ? "On your machine"
              : "In your browser"}
            <span aria-hidden> · </span>
            Rust {course.rustVersion}
          </p>
        </div>
      </div>

      {/* As wide as the code blocks, so the note fits on one line. */}
      <div className="mt-4">
        <AiNote mode={lesson.ai} />
        <LessonTools
          className="mt-4"
          markdown={lesson.markdown}
          title={lesson.title}
          rustVersion={course.rustVersion}
        />
      </div>

      <Goals
        title="By the end you can"
        goals={lesson.goals}
        className="mx-auto mt-5 max-w-measure"
      />
    </header>
  );
}

function Goals({
  title,
  goals,
  className,
}: {
  title: string;
  goals: string[];
  className?: string;
}) {
  return (
    <div className={className}>
      <h2 className={cn(kicker, "text-site-text-tertiary")}>{title}</h2>
      <ul className="mt-2.5 space-y-1.5 [&_code]:rounded-md [&_code]:border [&_code]:border-site-border [&_code]:bg-site-bg-secondary [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-medium [&_code]:font-mono [&_code]:text-[0.85em]">
        {goals.map((goal) => (
          <li
            key={goal}
            className="flex gap-3 text-pretty text-site-text leading-snug"
          >
            <span
              aria-hidden
              className="mt-[0.55em] size-1.5 shrink-0 rotate-45 bg-site-accent"
            />
            <span>{inlineCode(goal)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** After the body: the goals again, Mark as done, and where to go next. */
export function LessonEnd({
  course,
  lesson,
  place,
}: {
  course: Course;
  lesson: Lesson;
  place: Place;
}) {
  const lastOfStage = place.next?.stage.n !== place.stage.n;
  const stage = {
    n: place.stage.n,
    can: place.stage.can,
    complete: place.stage.complete,
    lessons: place.stage.lessons.map((l) => l.slug),
  };
  return (
    <footer className="mx-auto mt-10 max-w-measure">
      <section
        aria-label="Finish the lesson"
        className="rounded-2xl border border-site-border bg-site-card p-5 sm:p-6 dark:border-white/8"
      >
        <Goals title="Before you move on, can you" goals={lesson.goals} />
        <div className="mt-6 border-site-border border-t pt-5 dark:border-white/8">
          <MarkDone stage={stage} />
        </div>
      </section>

      {lastOfStage && <StageMilestone stage={stage} />}

      <nav
        aria-label="Lessons"
        className={cn(
          "mt-6 grid gap-3",
          place.prev && "sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]",
        )}
      >
        {place.prev && (
          <NavCard
            href={lessonHref(course, place.prev.lesson.slug)}
            kicker={`Previous · ${place.prev.lesson.number}`}
            title={place.prev.lesson.title}
            direction="prev"
          />
        )}
        {place.next ? (
          <NavCard
            href={lessonHref(course, place.next.lesson.slug)}
            kicker={`Next · ${place.next.lesson.number}`}
            title={place.next.lesson.title}
            meta={`About ${place.next.lesson.minutes} min`}
            direction="next"
          />
        ) : (
          <NavCard
            href={courseHref(course)}
            kicker="That's the last lesson for now"
            title="Back to the course"
            direction="next"
          />
        )}
      </nav>

      {!place.next && place.upcoming && (
        <WhatsNext stage={place.upcoming} className="mt-10" />
      )}
    </footer>
  );
}

function NavCard({
  href,
  kicker: label,
  title,
  meta,
  direction,
}: {
  href: string;
  kicker: string;
  title: string;
  meta?: string;
  direction: "prev" | "next";
}) {
  const next = direction === "next";
  return (
    <Link
      href={href}
      className={cn(
        "group flex items-center gap-3 rounded-xl border border-site-border p-4 transition-colors hover:border-site-border-hover dark:border-white/8 dark:hover:border-white/15",
        next ? "bg-site-card sm:order-2" : "sm:order-1",
        focusRing,
      )}
    >
      {!next && (
        <ArrowLeftIcon
          aria-hidden
          className="size-4 shrink-0 text-site-text-tertiary transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none"
        />
      )}
      <span className="min-w-0 flex-1">
        <span className={cn(kicker, "block text-site-text-tertiary")}>
          {label}
        </span>
        <span
          className={cn(
            "mt-1 block text-pretty font-display font-semibold leading-snug transition-colors group-hover:text-site-accent-text",
            next ? "text-site-text" : "text-site-text-secondary",
          )}
        >
          {title}
        </span>
        {meta && (
          <span className="mt-1 block font-mono text-site-text-tertiary text-xs">
            {meta}
          </span>
        )}
      </span>
      {next && (
        <ArrowRightIcon
          aria-hidden
          className="size-4 shrink-0 text-site-text-tertiary transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      )}
    </Link>
  );
}

/** "Stage N is being written" with the newsletter form. */
export function WhatsNext({
  stage,
  className,
  id,
}: {
  stage: OutlineStage;
  className?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      aria-labelledby="whats-next-heading"
      className={cn(
        "scroll-mt-28 rounded-2xl border border-site-border bg-site-bg-secondary/50 p-5 sm:p-6 dark:border-white/6 dark:bg-site-card",
        className,
      )}
    >
      <p className={cn(kicker, "text-site-text-tertiary")}>
        Stage {stage.n} · being written
      </p>
      <h2
        id="whats-next-heading"
        className="mt-2 font-display font-semibold text-lg text-site-text"
      >
        {stage.title}
      </h2>
      <p className="mt-1 mb-4 text-pretty text-site-text-secondary text-sm leading-relaxed">
        {`${stage.can} Subscribe to the newsletter to hear when it's out.`}
      </p>
      <SubscribeForm />
    </section>
  );
}
