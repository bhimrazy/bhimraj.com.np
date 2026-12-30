import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/container";
import { JsonLd } from "@/components/json-ld";
import {
  NextStepPanel,
  type PathSummary,
} from "@/components/resources/next-step-panel";
import { ProgressProvider } from "@/components/resources/progress-provider";
import { ResourceExplorer } from "@/components/resources/resource-explorer";
import {
  catalogueOverview,
  getPaths,
  getProgressCourses,
  getSortedResources,
  toCardData,
} from "@/components/resources/resources";
import { PageHeader } from "@/components/section-heading";
import { focusRing } from "@/components/surface";
import { formatHours } from "@/lib/format";
import { pageMetadata } from "@/lib/metadata";
import {
  buildBreadcrumbJsonLd,
  buildResourceCollectionJsonLd,
} from "@/lib/structured-data";
import { cn } from "@/lib/utils";

const TITLE = "Free AI and systems courses, books, talks and blogs";
const DESCRIPTION =
  "Free courses, books, talks and blogs on LLMs, agents, ML systems, reliability and security, from Stanford, MIT, Harvard and Google, with a short summary of each.";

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
    "security roadmap",
    "learning resources",
  ],
});

export default function Resources() {
  const sorted = getSortedResources();
  const resources = sorted.map(toCardData);
  const paths: PathSummary[] = getPaths().map((path) => ({
    slug: path.slug,
    title: path.title,
    startIf: path.startIf,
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
            resources: sorted.map((r) => ({ ...r, slug: r._meta.path })),
          }),
          buildBreadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Resources", path: "/resources" },
          ]),
        ]}
      />
      <ProgressProvider courses={getProgressCourses()}>
        <Container className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 px-4 pt-28 pb-7 sm:px-8 sm:pt-32 sm:pb-11 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <PageHeader
              eyebrow="Resources"
              title="Courses, books, talks and blogs I keep coming back to"
              description={
                <>
                  What I learn from on AI, running systems and security, nearly
                  all of it free. For hands-on courses I wrote myself, go to{" "}
                  <Link
                    href="/learn"
                    className={cn(
                      "rounded-sm font-medium text-site-accent-text transition-colors hover:text-site-text",
                      focusRing,
                    )}
                  >
                    Learn
                  </Link>
                  .
                </>
              }
            />
          </div>
          {paths.length > 0 && <NextStepPanel paths={paths} />}
        </Container>
        <section aria-label="All resources">
          <ResourceExplorer
            resources={resources}
            overview={catalogueOverview(resources)}
          />
        </section>
      </ProgressProvider>
    </main>
  );
}
