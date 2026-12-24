import type { Metadata } from "next";
import { Container } from "@/components/container";
import { courseHref } from "@/components/learn/catalog";
import { kicker } from "@/components/learn/chrome";
import {
  ProgressTools,
  StartButton,
} from "@/components/learn/course-home-client";
import { StageList } from "@/components/learn/course-map";
import { llmServerCourse as course } from "@/components/learn/courses";
import { DraftNote } from "@/components/learn/lesson-parts";
import { CourseProgressProvider } from "@/components/learn/lesson-provider";
import { getOutline } from "@/components/learn/lessons";
import { FreezeCard } from "@/components/learn/llm-server/freeze-card";
import { MeasuredTable } from "@/components/learn/llm-server/measured-table";
import { pageMetadata } from "@/lib/metadata";
import { cn } from "@/lib/utils";

export function generateMetadata(): Metadata {
  return pageMetadata({
    title: course.title,
    description: course.promise,
    path: courseHref(course),
    keywords: ["LLM inference", "LLM serving", "KV cache", "batching"],
    noindex: course.status === "draft",
  });
}

export default function LlmServerCoursePage() {
  const stages = getOutline(course);
  return (
    <CourseProgressProvider course={course.id}>
      <main data-no-chat-launcher className="pb-24">
        <Container className="px-5 pt-28 sm:px-8 sm:pt-32 lg:pt-44">
          {course.status === "draft" && <DraftNote className="mb-6" />}
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-center lg:gap-x-16">
            <header className="min-w-0">
              <p className={cn(kicker, "text-site-accent-text")}>
                Course · LLM serving
              </p>
              <h1 className="mt-3 font-display text-[2rem] leading-[1.1] font-bold tracking-tight text-balance text-site-text sm:text-5xl">
                {course.title}
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-pretty text-site-text-secondary sm:text-[17px]">
                {course.promise}
              </p>
              <div className="mt-10">
                <StartButton stages={stages} courseSlug={course.slug} />
              </div>
            </header>
            <FreezeCard />
          </div>

          <dl className="mt-14 grid gap-6 border-t border-site-border pt-6 text-sm sm:grid-cols-2 sm:gap-x-16 lg:mt-16 dark:border-white/8">
            <div>
              <dt className="font-medium text-site-text">Good for</dt>
              <dd className="mt-1 leading-relaxed text-pretty text-site-text-secondary">
                {course.forWho}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-site-text">You'll need</dt>
              <dd className="mt-1 leading-relaxed text-pretty text-site-text-secondary">
                Stage 1 needs only a browser: no maths, no code and no GPU. For
                the later stages you need some Python and your own computer.
                Stage 4 also downloads a small model, 639 MB.
              </dd>
            </div>
          </dl>

          <div className="mt-16 max-w-3xl space-y-16 lg:mt-20">
            <section aria-labelledby="stages-heading">
              <h2 id="stages-heading" className={heading}>
                Stages
              </h2>
              <p className={lead}>
                First you make the server's decisions yourself, with no code.
                You can stop there. If you know some Python, go on and write the
                program that makes them.
              </p>
              <div className="mt-8">
                <StageList stages={stages} courseSlug={course.slug} />
              </div>
            </section>

            <section aria-labelledby="numbers-heading">
              <h2 id="numbers-heading" className={heading}>
                Where the numbers come from
              </h2>
              <p className={lead}>
                The labs play at real speed, using times I measured on a Mac
                mini with a small model. One rule fits them to within 15%: a
                step costs 37 ms (thousandths of a second), plus 2.9 ms for each
                token in it. A data-centre GPU is much faster and shares a step
                among far more people, but it faces the same choices.
              </p>
              <div className="mt-6">
                <MeasuredTable />
              </div>
            </section>

            <section
              id="progress"
              aria-labelledby="progress-heading"
              className="scroll-mt-10"
            >
              <h2 id="progress-heading" className={heading}>
                Your progress
              </h2>
              <div className="mt-4">
                <ProgressTools />
              </div>
            </section>
          </div>
        </Container>
      </main>
    </CourseProgressProvider>
  );
}

const heading =
  "font-display font-semibold text-2xl text-site-text tracking-tight";
const lead = "mt-2 text-pretty text-site-text-secondary leading-relaxed";
