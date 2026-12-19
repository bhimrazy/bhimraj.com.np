import { ArrowLeftIcon, ArrowRightIcon } from "@radix-ui/react-icons";
import type { Lesson } from "content-collections";
import Link from "next/link";
import SubscribeForm from "@/components/blog/subscribe-form";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";
import {
  courseHref,
  lessonHref,
  type locate,
  notOutYet,
  type OutlineStage,
  requiredLessons,
} from "./catalog";
import { kicker } from "./chrome";
import type { Course } from "./courses";
import { LessonMeta } from "./lesson-meta";
import { MarkDone, StageMilestone } from "./mark-done";
import { inlineCode } from "./practice/inline-code";

/** Marks pages of a course that isn't public yet, so screenshots can't pass for live. */
export function DraftNote({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        kicker,
        "inline-flex rounded-md border border-dashed border-site-border-hover px-2.5 py-1 text-site-text-secondary",
        className,
      )}
    >
      Draft · not listed yet
    </p>
  );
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
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className={cn(kicker, "text-site-accent-text")}>
          {place.lesson.primer ? (
            <>
              Primer
              <span className="text-site-text-tertiary"> · Optional</span>
            </>
          ) : (
            <>
              Stage {place.stage.n} · {place.stage.title}
              <span className="text-site-text-tertiary">
                {place.index === 0
                  ? " · Optional lesson"
                  : ` · Lesson ${place.index} of ${place.total}`}
              </span>
            </>
          )}
        </p>
        {draft && <DraftNote />}
      </div>
      <h1 className="mt-4 font-display text-[2rem] leading-[1.1] font-bold tracking-tight text-balance text-site-text sm:text-5xl sm:leading-[1.05]">
        {lesson.title}
      </h1>
      <p className="mt-4 max-w-measure text-lg leading-relaxed text-pretty text-site-text-secondary">
        {lesson.summary}
      </p>
      <LessonMeta ai={lesson.ai}>
        About {lesson.minutes} min
        <span aria-hidden> · </span>
        {place.stage.where === "local" ? "On your machine" : "In your browser"}
      </LessonMeta>

      <Goals
        title="By the end you can"
        goals={lesson.goals}
        className="mt-6 max-w-measure"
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
      <h2 className="text-sm font-medium text-site-text-secondary">{title}</h2>
      <ul className="mt-2.5 space-y-1.5 [&_code]:rounded-md [&_code]:border [&_code]:border-site-border [&_code]:bg-site-bg-secondary [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.85em] [&_code]:font-medium">
        {goals.map((goal) => (
          <li
            key={goal}
            className="flex gap-3 leading-snug text-pretty text-site-text"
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
  const stage = {
    n: place.stage.n,
    can: place.stage.can,
    complete: place.stage.complete,
    lessons: requiredLessons(place.stage).map((l) => l.slug),
  };
  return (
    <footer className="mt-10">
      <section
        aria-label="Finish the lesson"
        className="rounded-xl border border-site-border bg-site-card p-5 sm:p-6 dark:border-white/8"
      >
        <Goals title="Before you move on, can you" goals={lesson.goals} />
        <div className="mt-6 border-t border-site-border pt-5 dark:border-white/8">
          <MarkDone stage={stage} />
        </div>
        {/* Plain <a>: next/link would swallow the chat click. On phones it is the
            only way in, since the launcher is hidden on lessons. */}
        <p className="mt-4 text-sm text-site-text-tertiary">
          Something unclear or broken?{" "}
          <a
            href="/#contact"
            data-open-chat="This lesson"
            className={cn(
              "rounded-sm underline underline-offset-4 hover:text-site-text",
              focusRing,
            )}
          >
            Tell me about it
          </a>
        </p>
      </section>

      {place.closesStage && <StageMilestone stage={stage} />}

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
            kicker="That's the course."
            sentence
            title="Back to the course"
            direction="next"
          />
        )}
      </nav>

      {/* The newsletter goes where the written main line ends, so an optional lesson after it doesn't hide it. */}
      {place.closesStage && place.endsMainLine && place.upcoming && (
        <WhatsNext stage={place.upcoming} className="mt-10" />
      )}
      {!place.next && place.endsMainLine && !place.upcoming && (
        <CourseFinished className="mt-10" />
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
  sentence = false,
}: {
  href: string;
  kicker: string;
  /** The label is a sentence, not a label: no mono caps. */
  sentence?: boolean;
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
        <span
          className={cn(
            sentence ? "text-sm" : kicker,
            "block text-site-text-tertiary",
          )}
        >
          {label}
        </span>
        <span
          className={cn(
            "mt-1 block font-display leading-snug font-semibold text-pretty transition-colors group-hover:text-site-accent-text",
            next ? "text-site-text" : "text-site-text-secondary",
          )}
        >
          {title}
        </span>
        {meta && (
          <span className="mt-1 block font-mono text-xs text-site-text-tertiary">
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

/** "Stage N · being written" (or planned) with the newsletter form. */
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
        "scroll-mt-10 rounded-xl border border-site-border bg-site-bg-secondary/50 p-5 sm:p-6 dark:border-white/8 dark:bg-site-card",
        className,
      )}
    >
      <p className={cn(kicker, "text-site-text-tertiary")}>
        Stage {stage.n} · {notOutYet(stage)}
      </p>
      <h2
        id="whats-next-heading"
        className="mt-2 font-display text-lg font-semibold text-site-text"
      >
        {stage.title}
      </h2>
      <p className="mt-1 mb-4 text-sm leading-relaxed text-pretty text-site-text-secondary">
        {`${stage.can} Subscribe to the newsletter to hear when it's out.`}
      </p>
      <SubscribeForm />
    </section>
  );
}

/** After the last lesson: share your timings, and hear about the Extras. */
function CourseFinished({ className }: { className?: string }) {
  const link = cn(
    "rounded-sm font-medium text-site-accent-text underline decoration-site-accent/50 underline-offset-4 hover:decoration-site-accent",
    focusRing,
  );
  return (
    <section
      aria-labelledby="course-finished-heading"
      className={cn(
        "rounded-xl border border-site-border bg-site-bg-secondary/50 p-5 sm:p-6 dark:border-white/8 dark:bg-site-card",
        className,
      )}
    >
      <p className={cn(kicker, "text-site-text-tertiary")}>
        You finished the course
      </p>
      <h2
        id="course-finished-heading"
        className="mt-2 font-display text-lg font-semibold text-site-text"
      >
        Share your numbers
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-pretty text-site-text-secondary">
        Post what{" "}
        <code className="rounded-md border border-site-border bg-site-bg-secondary px-1.5 py-0.5 font-mono text-[0.85em] font-medium">
          compare.py
        </code>{" "}
        printed, and the machine you ran it on,{" "}
        <a href="#comments-heading" className={link}>
          in the comments below
        </a>
        . Or{" "}
        {/* Plain <a>, as above: next/link would swallow the chat click. */}
        <a href="/#contact" data-open-chat="This lesson" className={link}>
          send them to me
        </a>{" "}
        if you'd rather not post.
      </p>
      <p className="mt-3 mb-4 text-sm leading-relaxed text-pretty text-site-text-secondary">
        The Extras are planned: a command-line tool for your tokenizer, and
        matching GPT-2's tokenizer id for id. Subscribe to the newsletter to
        hear when they're out.
      </p>
      <SubscribeForm />
    </section>
  );
}
