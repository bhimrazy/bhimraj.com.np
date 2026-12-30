import { ChevronLeftIcon, VideoIcon } from "@radix-ui/react-icons";
import { allLearningPaths } from "content-collections";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { EndMark } from "@/components/blog/post-end";
import { Chip } from "@/components/chip";
import { Container } from "@/components/container";
import { JsonLd } from "@/components/json-ld";
import { PathCard } from "@/components/resources/path-card";
import {
  getPath,
  getPaths,
  type PathStep,
} from "@/components/resources/resources";
import { groupByStage } from "@/components/resources/stages";
import { StepMarker } from "@/components/resources/step-marker";
import { KIND_LABELS } from "@/components/resources/taxonomy";
import { focusRing, surface } from "@/components/surface";
import { formatHours } from "@/lib/format";
import { pageMetadata } from "@/lib/metadata";
import {
  buildBreadcrumbJsonLd,
  buildLearningPathJsonLd,
} from "@/lib/structured-data";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return allLearningPaths.map((p) => ({ slug: p._meta.path }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const path = getPath((await params).slug);
  if (!path) return { title: "Not found" };
  return pageMetadata({
    title: path.title,
    description: `${path.promise} A learning path of ${path.steps.length} free resources, in order.`,
    path: `/resources/paths/${path.slug}`,
    keywords: ["learning path", ...path.steps.map((s) => s.resource.title)],
    ownCard: true,
  });
}

export default async function PathPage({ params }: Props) {
  const path = getPath((await params).slug);
  if (!path) notFound();

  const others = getPaths().filter((p) => p.slug !== path.slug);
  const hasLectures = path.steps.some((s) => s.lectureIds.length > 0);
  const facts = [
    "Learning path",
    path.stages.length > 0 && `${path.stages.length} stages`,
    `${path.steps.length} steps`,
    path.totalSec > 0 && `${formatHours(path.totalSec)} of lectures`,
  ].filter((fact): fact is string => Boolean(fact));
  const groups = groupByStage(path.steps, path.stages);

  return (
    <main>
      <JsonLd
        data={[
          buildLearningPathJsonLd({
            slug: path.slug,
            title: path.title,
            promise: path.promise,
            steps: path.steps.map((s) => s.resource),
          }),
          buildBreadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Resources", path: "/resources" },
            { name: path.title, path: `/resources/paths/${path.slug}` },
          ]),
        ]}
      />

      {/* One centred column, like project pages, so the page isn't a
          narrow strip on the left of a wide screen. */}
      <Container className="px-4 pt-28 pb-10 sm:px-8 sm:pt-32">
        <div className="mx-auto max-w-3xl">
          <Link
            href="/resources#paths"
            className={cn(
              "-my-3.5 inline-flex items-center gap-1 rounded-sm py-3.5 font-mono text-xs text-site-text-tertiary transition-colors hover:text-site-text",
              focusRing,
            )}
          >
            <ChevronLeftIcon aria-hidden className="size-3.5" />
            Resources
          </Link>

          <header className="mt-6">
            <p className="font-mono text-xs tracking-[1.5px] text-site-accent-text uppercase">
              {facts.map((fact, i) => (
                <Fragment key={fact}>
                  {/* The no-break space keeps the dot at the line's end. */}
                  {i > 0 && "\u00a0· "}
                  <span className="whitespace-nowrap">{fact}</span>
                </Fragment>
              ))}
            </p>
            <h1 className="mt-3 font-display text-3xl leading-[1.1] font-bold tracking-tight text-balance text-site-text sm:text-5xl">
              {path.title}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-pretty text-site-text-secondary sm:text-[17px]">
              {path.promise}
            </p>
            <dl className="mt-6 max-w-2xl border-l-2 border-site-accent/40 pl-4 text-sm">
              <dt className="font-mono text-xs tracking-wider text-site-text-tertiary uppercase">
                Good for
              </dt>
              <dd className="mt-1 leading-relaxed text-pretty text-site-text-secondary">
                {path.forWho}
              </dd>
            </dl>
            {path.intro && (
              <div
                className="prose mt-6 max-w-none dark:prose-invert prose-p:leading-relaxed prose-p:text-site-text-secondary dark:prose-p:text-site-text-secondary prose-a:text-site-accent-text prose-li:text-site-text-secondary dark:prose-li:text-site-text-secondary"
                // eslint-disable-next-line react/no-danger -- compiled from my own markdown at build time
                dangerouslySetInnerHTML={{ __html: path.intro }}
              />
            )}
            {path.stages.length > 0 && (
              <nav aria-label="Stages" className="mt-8">
                <ol className="divide-y divide-site-border border-y border-site-border dark:divide-white/8 dark:border-white/8">
                  {groups.map(({ stage, first, steps }, index) => (
                    <li key={first}>
                      <a
                        href={`#stage-${index + 1}`}
                        className={cn(
                          "group/link flex items-baseline gap-4 rounded-sm py-3 transition-colors hover:text-site-accent-text",
                          focusRing,
                        )}
                      >
                        <span
                          aria-hidden
                          className="font-mono text-xs text-site-accent-text"
                        >
                          {index + 1}
                        </span>
                        <span className="font-medium">{stage?.title}</span>
                        <span className="ml-auto shrink-0 font-mono text-xs text-site-text-tertiary">
                          {steps.length > 1
                            ? `Steps ${first}–${first + steps.length - 1}`
                            : `Step ${first}`}
                        </span>
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            )}
          </header>
        </div>
      </Container>

      <Container className="px-4 pb-16 sm:px-8">
        <div className="mx-auto max-w-3xl">
          {groups.map(({ stage, first, steps }, index) => {
            const headingId = stage ? `stage-${index + 1}` : "route-heading";
            return (
              <section
                key={headingId}
                aria-labelledby={headingId}
                className="mt-14 first:mt-0"
              >
                {stage ? (
                  <header className="mb-6">
                    <p className="font-mono text-xs tracking-[1.5px] text-site-accent-text uppercase">
                      Stage {index + 1}
                    </p>
                    <h2
                      id={headingId}
                      className="mt-2 scroll-mt-12 font-display text-2xl font-semibold tracking-tight text-balance text-site-text"
                    >
                      {stage.title}
                    </h2>
                    <p className="mt-2 max-w-2xl leading-relaxed text-pretty text-site-text-secondary">
                      {stage.goal}
                    </p>
                  </header>
                ) : (
                  <h2 id={headingId} className="sr-only">
                    The route, in order
                  </h2>
                )}
                <ol start={first}>
                  {steps.map((step, i) => (
                    <Step
                      key={step.resource.slug}
                      step={step}
                      position={first + i}
                      last={i === steps.length - 1}
                    />
                  ))}
                </ol>
              </section>
            );
          })}
          <p className="mt-8 max-w-2xl text-xs leading-relaxed text-pretty text-site-text-tertiary sm:ml-14">
            {path.totalSec > 0 &&
              `Hours count only the lectures posted on YouTube so far${path.untimed > 0 ? `; ${path.untimed === 1 ? "one step has" : `${path.untimed} steps have`} no recordings to count` : ""}. `}
            {hasLectures &&
              "Tick lectures on a course page and its step fills in here. That progress stays in your browser."}
          </p>
        </div>
      </Container>

      <Container className="px-4 pb-20 sm:px-8">
        <div className="mx-auto max-w-3xl">
          <EndMark className="mb-12" />
          {others.length > 0 && (
            <section aria-labelledby="more-paths">
              <h2
                id="more-paths"
                className="font-display text-2xl font-semibold tracking-tight text-site-text"
              >
                {others.length === 1 ? "Another path" : "More paths"}
              </h2>
              <ul className="mt-5 grid gap-4">
                {others.map((p) => (
                  <li key={p.slug}>
                    <PathCard path={p} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </Container>
    </main>
  );
}

function Step({
  step,
  position,
  last,
}: {
  step: PathStep;
  position: number;
  last: boolean;
}) {
  const r = step.resource;
  const linkClass = cn(
    "group/link -my-2 block rounded-sm py-2 transition-colors hover:text-site-accent-text",
    focusRing,
  );
  const arrow = (glyph: string) => (
    <span
      aria-hidden
      className="ml-1.5 inline-block text-sm text-site-accent-text transition-transform group-hover/link:translate-x-0.5"
    >
      {glyph}
    </span>
  );

  return (
    <li className="relative grid grid-cols-[40px_minmax(0,1fr)] gap-x-3 pb-6 last:pb-0 sm:gap-x-4">
      {/* The rail between markers; the last step ends the line. */}
      {!last && (
        <span
          aria-hidden
          className="absolute top-10 bottom-0 left-5 w-px -translate-x-1/2 bg-site-border dark:bg-white/8"
        />
      )}
      <StepMarker
        position={position}
        course={r.slug}
        lectureIds={step.lectureIds}
      />
      <article className={cn(surface, "p-4 sm:p-6")}>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1.5 font-mono text-2xs text-site-text-tertiary">
          <Chip tone="neutral">{KIND_LABELS[r.kind].one}</Chip>
          <span className="text-site-text-secondary">{r.source}</span>
          {r.term && (
            <>
              <span aria-hidden>·</span>
              <span>{r.term}</span>
            </>
          )}
          {r.lectureCount > 0 && (
            <span className="inline-flex items-center gap-1 sm:ml-auto">
              <VideoIcon aria-hidden className="size-3" />
              {`${r.lectureCount} lectures · ${formatHours(r.totalSec)}`}
            </span>
          )}
        </p>
        <h3 className="mt-3 font-display text-lg leading-snug font-semibold tracking-tight text-pretty text-site-text">
          {r.hasPage ? (
            <Link href={`/resources/${r.slug}`} className={linkClass}>
              {r.title}
              {arrow("→")}
            </Link>
          ) : (
            <a
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              {r.title}
              {arrow("↗")}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
        </h3>
        <p className="mt-2 leading-relaxed text-pretty text-site-text">
          {step.why}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-pretty text-site-text-tertiary">
          {r.tldr}
        </p>
      </article>
    </li>
  );
}
