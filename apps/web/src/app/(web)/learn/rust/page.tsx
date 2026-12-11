import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Container } from "@/components/container";
import { JsonLd } from "@/components/json-ld";
import { AiModes } from "@/components/learn/ai-label";
import { courseHref, courseTeaches } from "@/components/learn/catalog";
import { kicker } from "@/components/learn/chrome";
import {
  ProgressTools,
  StartButton,
} from "@/components/learn/course-home-client";
import { RouteMap, StageList } from "@/components/learn/course-map";
import { rustCourse as course } from "@/components/learn/courses";
import { TokenizeDemo } from "@/components/learn/figures";
import { DraftNote, WhatsNext } from "@/components/learn/lesson-parts";
import { CourseProgressProvider } from "@/components/learn/lesson-provider";
import { getOutline } from "@/components/learn/lessons";
import { surface } from "@/components/surface";
import { pageMetadata } from "@/lib/metadata";
import {
  buildBreadcrumbJsonLd,
  buildLearnCourseJsonLd,
} from "@/lib/structured-data";
import { cn } from "@/lib/utils";

export function generateMetadata(): Metadata {
  return pageMetadata({
    title: course.title,
    description: course.promise,
    path: courseHref(course),
    keywords: ["Rust", "Rust for Python developers", "tokenizer", "BPE"],
    ownCard: true,
    noindex: course.status === "draft",
  });
}

const LOOP = [
  ["Predict", "Guess what a snippet does before you run it."],
  ["Run", "Run real Rust from the page. Stages 1 to 4 need nothing installed."],
  [
    "Read",
    "Read what the compiler says. Each lesson is built around one of its errors.",
  ],
  ["Build", "Write the next piece of your tokenizer and check it."],
  ["Explain", "Put why it works in your own words. Only you see it."],
] as const;

export default function RustCoursePage() {
  const stages = getOutline(course);
  const browserStages = stages.filter(
    (s) => s.where === "browser" && !s.optional,
  ).length;
  const upcoming = stages.find((s) => s.planned && !s.optional);

  return (
    <CourseProgressProvider course={course.id}>
      {/* The feedback launcher would cover stage text on phones. */}
      <main data-no-chat-launcher className="pb-24">
        <JsonLd
          data={[
            buildLearnCourseJsonLd({
              title: course.title,
              description: course.promise,
              path: courseHref(course),
              teaches: courseTeaches(course),
              educationalLevel: course.level,
              prerequisites: course.prerequisites,
            }),
            buildBreadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: course.title, path: courseHref(course) },
            ]),
          ]}
        />
        <Container className="px-5 pt-28 sm:px-8 sm:pt-32">
          {course.status === "draft" && <DraftNote className="mb-6" />}
          {/* The hero shares the columns of the grid below, so the demo lines up with the facts card under it. */}
          <div className={cn(columns, "grid gap-10 lg:items-start")}>
            <header className="min-w-0">
              <p className={cn(kicker, "text-site-accent-text")}>
                Course · Rust for Python developers
              </p>
              <h1 className="mt-3 text-balance font-bold font-display text-[2rem] text-site-text leading-[1.1] tracking-tight sm:text-5xl">
                {course.title}
              </h1>
              <p className="mt-5 max-w-2xl text-pretty text-base text-site-text-secondary leading-relaxed sm:text-[17px]">
                {course.promise}
              </p>
              <div className="mt-8">
                <StartButton stages={stages} courseSlug={course.slug} />
              </div>
              <p className="mt-5 font-mono text-site-text-tertiary text-xs">
                Free · no sign-up · stages 1–{browserStages} run in your browser
              </p>
            </header>
            <div className="min-w-0 max-w-xl [&>figure]:my-0">
              <TokenizeDemo />
            </div>
          </div>

          {/* Spans both columns so it ends where the side column does. Shown from lg, like the map. */}
          <div className={cn(columns, "mt-14 hidden lg:grid")}>
            <div className="min-w-0 lg:col-span-2">
              <RouteMap stages={stages} />
            </div>
          </div>

          {/* At lg the facts and "being written" sit beside the stages, so the right side isn't empty for the whole scroll. */}
          <div className={cn(columns, "mt-12 grid gap-16 lg:mt-20")}>
            <section aria-labelledby="stages-heading" className="min-w-0">
              <h2 id="stages-heading" className={heading}>
                Stages
              </h2>
              <p className={lead}>
                Each stage ends with your tokenizer able to do something new.
              </p>
              <div className="mt-8">
                <StageList stages={stages} courseSlug={course.slug} />
              </div>
            </section>

            <aside className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
              <div className="space-y-6 lg:sticky lg:top-28">
                <dl
                  className={cn(
                    surface,
                    "grid gap-4 p-5 text-sm sm:grid-cols-2 sm:p-6 lg:grid-cols-1",
                  )}
                >
                  <Fact label="Good for">{course.forWho}</Fact>
                  <Fact label="You'll need">
                    A browser for stages 1 to {browserStages}. The later stages
                    run on your own machine, with Rust installed.
                  </Fact>
                </dl>
                {upcoming && <WhatsNext stage={upcoming} id="next-stage" />}
              </div>
            </aside>

            <div className="min-w-0 space-y-16 lg:col-start-1">
              <section aria-labelledby="how-heading">
                <h2 id="how-heading" className={heading}>
                  How lessons work
                </h2>
                <ol className="mt-6 grid gap-x-6 gap-y-5 lg:grid-cols-5">
                  {LOOP.map(([name, line], i) => (
                    <li
                      key={name}
                      className="flex gap-3 lg:flex-col lg:gap-2 lg:border-site-border lg:border-t lg:pt-3 lg:dark:border-white/8"
                    >
                      <p
                        className={cn(
                          kicker,
                          "w-20 shrink-0 pt-0.5 text-site-text-secondary lg:w-auto",
                        )}
                      >
                        <span className="text-site-text-tertiary">{i + 1}</span>{" "}
                        {name}
                      </p>
                      <p className="text-pretty text-site-text-secondary text-sm leading-relaxed">
                        {line}
                      </p>
                    </li>
                  ))}
                </ol>
              </section>

              <section aria-labelledby="ai-heading">
                <h2 id="ai-heading" className={heading}>
                  Learning with AI open
                </h2>
                <p className={cn(lead, "mb-6")}>
                  You'll have an assistant in the next tab, and that's fine.
                  Each lesson says how to use it, with one of four labels.
                </p>
                <AiModes />
              </section>

              <section aria-labelledby="written-heading">
                <h2 id="written-heading" className={heading}>
                  Written while I learn
                </h2>
                <div className="mt-4 space-y-3 text-pretty text-site-text-secondary leading-relaxed">
                  <p>
                    I write Python for a living and I'm learning Rust as I write
                    this course. Each lesson is the explanation I wanted when I
                    hit the same error.
                  </p>
                  <p>
                    Lessons are written against Rust {course.rustVersion} (2024
                    edition). If something is wrong or unclear, say so in the
                    comments under the lesson.
                  </p>
                </div>
              </section>

              <section
                id="progress"
                aria-labelledby="progress-heading"
                className="scroll-mt-28"
              >
                <h2 id="progress-heading" className={heading}>
                  Your progress
                </h2>
                <div className="mt-4">
                  <ProgressTools />
                </div>
              </section>
            </div>
          </div>
        </Container>
      </main>
    </CourseProgressProvider>
  );
}

/** Main column and side column, for the hero and the body. */
const columns = "lg:grid-cols-[minmax(0,48rem)_20rem] lg:gap-x-16 xl:gap-x-24";
const heading =
  "font-display font-semibold text-2xl text-site-text tracking-tight";
const lead = "mt-2 text-pretty text-site-text-secondary leading-relaxed";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="font-medium text-site-text text-sm">{label}</dt>
      <dd className="mt-1 text-pretty text-site-text-secondary leading-relaxed">
        {children}
      </dd>
    </div>
  );
}
