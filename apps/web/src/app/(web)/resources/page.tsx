import type { Metadata } from "next";
import { Fragment } from "react";
import { Container } from "@/components/container";
import { JsonLd } from "@/components/json-ld";
import { ContinuePanel } from "@/components/resources/next-step-panel";
import { ProgressProvider } from "@/components/resources/progress-provider";
import { ResourceExplorer } from "@/components/resources/resource-explorer";
import {
  getCatalogueStats,
  getPaths,
  getProgressCourses,
  getSortedResources,
  toCardData,
} from "@/components/resources/resources";
import { type PathSummary, StartHere } from "@/components/resources/start-here";
import { KIND_LABELS } from "@/components/resources/taxonomy";
import { PageHeader } from "@/components/section-heading";
import { formatHours, formatShortDate } from "@/lib/format";
import { pageMetadata } from "@/lib/metadata";
import {
  buildBreadcrumbJsonLd,
  buildResourceCollectionJsonLd,
} from "@/lib/structured-data";

const TITLE = "Free AI and systems courses, books and talks";
const DESCRIPTION =
  "Free courses, books and talks on LLMs, agents, efficient AI, ML systems and reliability, from Stanford, MIT, Harvard and Google, with a short summary of each.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/resources",
  keywords: [
    "free AI courses",
    "LLM course",
    "AI agents course",
    "efficient AI",
    "ML systems",
    "SRE book",
    "learning resources",
  ],
});

export default function Resources() {
  const sorted = getSortedResources();
  const resources = sorted.map(toCardData);
  const stats = getCatalogueStats(resources);
  // A set `cover` names the entry as well as a course code does; a derived
  // surname ("Robinson") does not, so those steps show their kind.
  const coverSet = new Set(
    sorted.filter((r) => r.cover).map((r) => r._meta.path),
  );
  const paths: PathSummary[] = getPaths().map((path) => ({
    slug: path.slug,
    title: path.title,
    steps: path.steps.map((s) =>
      s.resource.shortTitle !== s.resource.title ||
      coverSet.has(s.resource.slug)
        ? s.resource.cover
        : KIND_LABELS[s.resource.kind].one,
    ),
    stepCount: path.steps.length,
    hours: path.totalSec > 0 ? formatHours(path.totalSec) : null,
  }));

  return (
    <main>
      <JsonLd
        data={[
          buildResourceCollectionJsonLd({
            path: "/resources",
            name: TITLE,
            description: DESCRIPTION,
            resources: sorted,
          }),
          buildBreadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Resources", path: "/resources" },
          ]),
        ]}
      />
      <ProgressProvider courses={getProgressCourses()}>
        <Container className="grid items-start gap-8 px-4 pt-28 pb-10 sm:px-8 sm:pt-32 sm:pb-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12">
          <div>
            <PageHeader
              eyebrow="Resources"
              title="Courses, books and talks I keep coming back to"
              description="The material I learn from on LLMs, agents, efficient AI and running systems. Nearly all of it is free, and each entry says in a line what it covers."
            >
              <p className="mt-4.5 font-mono text-xs text-site-text-tertiary">
                {[
                  stats.kinds,
                  stats.hours && `${stats.hours} of lectures`,
                  stats.updated && `updated ${formatShortDate(stats.updated)}`,
                ]
                  .filter((part): part is string => Boolean(part))
                  .map((part, i) => (
                    // Each part stays on one line when the row wraps.
                    <Fragment key={part}>
                      {/* The no-break space keeps the dot at the line's end. */}
                      {i > 0 && "\u00a0· "}
                      <span className="whitespace-nowrap">{part}</span>
                    </Fragment>
                  ))}
              </p>
            </PageHeader>
          </div>
          <ContinuePanel />
        </Container>
        {paths.length > 0 && (
          <Container className="px-4 pb-14 sm:px-8 sm:pb-20">
            <StartHere paths={paths} />
          </Container>
        )}
        <section aria-label="All resources">
          <ResourceExplorer resources={resources} />
        </section>
      </ProgressProvider>
    </main>
  );
}
