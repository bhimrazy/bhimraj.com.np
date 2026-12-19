import { ChevronLeftIcon } from "@radix-ui/react-icons";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/container";
import { JsonLd } from "@/components/json-ld";
import { CardGrid } from "@/components/resources/card-grid";
import {
  groupsOf,
  hueOf,
  kindSections,
  kindSummary,
} from "@/components/resources/catalogue";
import { ProgressProvider } from "@/components/resources/progress-provider";
import {
  getProgressCourses,
  getSortedResources,
  toCardData,
} from "@/components/resources/resources";
import {
  GROUP_INFO,
  KIND_LABELS,
  RESOURCE_KINDS,
  TOPIC_GROUPS,
  type TopicGroup,
} from "@/components/resources/taxonomy";
import { focusRing } from "@/components/surface";
import { pageMetadata } from "@/lib/metadata";
import {
  buildBreadcrumbJsonLd,
  buildResourceCollectionJsonLd,
} from "@/lib/structured-data";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ group: string }> };

/** Every entry a topic chip finds, in catalogue order. */
function entriesIn(group: TopicGroup) {
  return getSortedResources().filter((r) => groupsOf(r.topics).includes(group));
}

const isGroup = (value: string): value is TopicGroup =>
  (TOPIC_GROUPS as readonly string[]).includes(value);

/** "courses, books and talks", for the title. */
function kindWords(kinds: string[]): string {
  const words = RESOURCE_KINDS.filter((k) => kinds.includes(k)).map((k) =>
    KIND_LABELS[k].many.toLowerCase(),
  );
  return words.length <= 1
    ? words.join("")
    : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

export function generateStaticParams() {
  return TOPIC_GROUPS.filter((g) => entriesIn(g).length > 0).map((group) => ({
    group,
  }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { group } = await params;
  if (!isGroup(group)) return { title: "Not found" };
  const entries = entriesIn(group);
  const info = GROUP_INFO[group];
  return pageMetadata({
    title: `${info.heading}: free ${kindWords(entries.map((r) => r.kind))}`,
    description: `${info.about} ${kindSummary(entries.map((r) => r.kind))}, each with a line on what it covers.`,
    path: `/resources/topics/${group}`,
    keywords: [info.label, ...entries.map((r) => r.title)],
  });
}

export default async function TopicPage({ params }: Props) {
  const { group } = await params;
  if (!isGroup(group)) notFound();
  const sorted = entriesIn(group);
  const info = GROUP_INFO[group];
  const path = `/resources/topics/${group}`;
  const others = TOPIC_GROUPS.filter(
    (g) => g !== group && entriesIn(g).length > 0,
  );

  return (
    <main>
      <JsonLd
        data={[
          buildResourceCollectionJsonLd({
            path,
            name: info.heading,
            description: info.about,
            resources: sorted.map((r) => ({ ...r, slug: r._meta.path })),
          }),
          buildBreadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Resources", path: "/resources" },
            { name: info.heading, path },
          ]),
        ]}
      />

      <Container className="px-4 pt-28 pb-4 sm:px-8 sm:pt-32">
        <Link
          href="/resources"
          className={cn(
            "-my-3.5 inline-flex items-center gap-1 rounded-sm py-3.5 font-mono text-xs text-site-text-tertiary transition-colors hover:text-site-text",
            focusRing,
          )}
        >
          <ChevronLeftIcon aria-hidden className="size-3.5" />
          Resources
        </Link>
        <header className="mt-6 max-w-3xl">
          <p className="flex items-center gap-2 font-mono text-xs tracking-[1.5px] text-site-accent-text uppercase">
            <span
              aria-hidden
              className={cn("size-1.75 rounded-full", hueOf(group).dot)}
            />
            {kindSummary(sorted.map((r) => r.kind))}
          </p>
          <h1 className="mt-3 font-display text-3xl leading-[1.1] font-bold tracking-tight text-balance text-site-text sm:text-5xl">
            {info.heading}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-pretty text-site-text-secondary sm:text-[17px]">
            {info.about}
          </p>
        </header>
      </Container>

      <ProgressProvider courses={getProgressCourses()}>
        <Container className="px-4 pb-16 sm:px-8 sm:pb-20">
          {kindSections(sorted.map(toCardData)).map(({ kind, items }) => (
            <section key={kind} aria-labelledby={`kind-${kind}`}>
              <h2
                id={`kind-${kind}`}
                className="flex items-center gap-2.5 pt-8 pb-4 font-mono text-xs font-medium tracking-[0.06em] text-site-text-secondary uppercase after:h-px after:flex-1 after:bg-site-border sm:pt-10 sm:pb-5"
              >
                <span>
                  {KIND_LABELS[kind].many}
                  <span className="text-site-text-tertiary">
                    {" "}
                    · {items.length}
                  </span>
                </span>
              </h2>
              <CardGrid items={items} />
            </section>
          ))}
        </Container>
      </ProgressProvider>

      {others.length > 0 && (
        <Container className="px-4 pb-20 sm:px-8 sm:pb-24">
          <nav
            aria-label="Other topics"
            className="border-t border-site-border pt-6"
          >
            <p className="font-mono text-xs text-site-text-tertiary">
              Other topics
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {others.map((g) => (
                <li key={g}>
                  <Link
                    href={`/resources/topics/${g}`}
                    className={cn(
                      "inline-flex min-h-8.5 items-center gap-2 rounded-full border border-site-border bg-site-card px-3.5 font-mono text-xs text-site-text-secondary transition-colors hover:border-site-border-hover hover:text-site-text",
                      focusRing,
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn("size-1.5 rounded-full", hueOf(g).dot)}
                    />
                    {GROUP_INFO[g].heading}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </Container>
      )}
    </main>
  );
}
