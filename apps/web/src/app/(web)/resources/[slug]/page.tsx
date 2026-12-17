import { ChevronLeftIcon } from "@radix-ui/react-icons";
import { allResources } from "content-collections";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import Comments from "@/components/blog/comments";
import { EndMark } from "@/components/blog/post-end";
import { Chip } from "@/components/chip";
import { Container } from "@/components/container";
import { JsonLd } from "@/components/json-ld";
import {
  EditionHeader,
  EditionLectures,
  EditionText,
} from "@/components/resources/course-editions";
import { groupMaterials } from "@/components/resources/materials";
import {
  getLectures,
  getPathsWith,
  getResource,
  totalSeconds,
} from "@/components/resources/resources";
import {
  KIND_LABELS,
  STATUS_LABELS,
  TOPIC_LABELS,
} from "@/components/resources/taxonomy";
import { focusRing, surface } from "@/components/surface";
import { formatHours } from "@/lib/format";
import { pageMetadata } from "@/lib/metadata";
import {
  buildBreadcrumbJsonLd,
  buildCourseJsonLd,
} from "@/lib/structured-data";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return allResources
    .filter((r) => r.hasPage)
    .map((r) => ({ slug: r._meta.path }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resource = getResource((await params).slug);
  if (!resource?.hasPage) return { title: "Not found" };
  const lectures = getLectures(resource);
  const facts =
    lectures.length > 0
      ? ` ${lectures.length} lectures, ${formatHours(totalSeconds(lectures))}.`
      : "";
  const withFacts = `${resource.tldr}${facts}`;
  return pageMetadata({
    title: resource.title,
    description: withFacts.length <= 160 ? withFacts : resource.tldr,
    path: `/resources/${resource._meta.path}`,
    keywords: [resource.source, ...resource.topics.map((t) => TOPIC_LABELS[t])],
    ownCard: true,
    byline: resource.source,
  });
}

export default async function ResourcePage({ params }: Props) {
  const resource = getResource((await params).slug);
  if (!resource?.hasPage) notFound();

  const slug = resource._meta.path;
  const editions = resource.editions.map((edition) => {
    const lectures = getLectures(resource, edition);
    const { byLecture, general } = groupMaterials(edition.materials);
    return {
      edition,
      lectures,
      general,
      byLecture,
      playlistUrl: edition.playlist
        ? `https://www.youtube.com/playlist?list=${edition.playlist}`
        : null,
    };
  });
  const [first] = editions;
  const defaultLectures = first?.lectures ?? [];
  const inPaths = getPathsWith(slug);
  const many = resource.editions.length > 1;
  const peopleVary = resource.editions.some(
    (e) => e.people.join() !== resource.people.join(),
  );

  // Kept short so it stays on one line at phone width: the switcher, or the
  // lecture list's header, carries the lecture count and hours.
  const facts = [
    KIND_LABELS[resource.kind].one,
    resource.source,
    !many && resource.term,
  ].filter((f): f is string => Boolean(f));

  return (
    <main>
      <JsonLd
        data={[
          buildCourseJsonLd({
            title: resource.title,
            tldr: resource.tldr,
            slug,
            url: resource.url,
            source: resource.source,
            people: resource.people,
            editions: editions.map(({ edition, lectures }) => ({
              term: edition.term,
              url: edition.url,
              people: edition.people,
              totalSec: totalSeconds(lectures),
            })),
          }),
          buildBreadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Resources", path: "/resources" },
            { name: resource.title, path: `/resources/${slug}` },
          ]),
        ]}
      />

      <Container className="px-4 pt-28 pb-10 sm:px-8 sm:pt-32">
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
          <p className="font-mono text-xs tracking-[1.5px] text-site-accent-text uppercase">
            {facts.map((fact, i) => (
              <Fragment key={fact}>
                {i > 0 && " · "}
                <span className="whitespace-nowrap">{fact}</span>
              </Fragment>
            ))}
          </p>
          <h1 className="mt-3 font-display text-3xl leading-[1.1] font-bold tracking-tight text-balance text-site-text sm:text-5xl">
            {resource.title}
          </h1>
          {peopleVary ? (
            <EditionText
              className="mt-3 text-site-text-secondary"
              editions={editions.map(({ edition }) => ({
                id: edition.id,
                playable: Boolean(edition.playlist),
                text: edition.people.join(", "),
              }))}
            />
          ) : (
            resource.people.length > 0 && (
              <p className="mt-3 text-site-text-secondary">
                {resource.people.join(", ")}
              </p>
            )
          )}
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-pretty text-site-text-secondary sm:text-[17px]">
            {resource.tldr}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            {resource.status && <Chip>{STATUS_LABELS[resource.status]}</Chip>}
            {resource.watched !== undefined && defaultLectures.length > 0 && (
              <Chip>
                {resource.watched >= defaultLectures.length
                  ? "I've watched it all"
                  : `I've watched ${resource.watched} of ${defaultLectures.length}`}
                {/* `watched` counts the default edition. */}
                {many && first?.edition.term
                  ? ` in ${first.edition.term}`
                  : null}
              </Chip>
            )}
            {resource.topics.map((t) => (
              <Chip key={t} tone="neutral">
                {TOPIC_LABELS[t]}
              </Chip>
            ))}
          </div>

          <EditionHeader
            course={slug}
            editions={editions.map(({ edition, lectures, playlistUrl }) => ({
              id: edition.id,
              term: edition.term,
              url: edition.url,
              playlistUrl,
              playable: Boolean(edition.playlist),
              lectureIds: lectures.map((l) => l.id),
            }))}
          />

          {inPaths.length > 0 && (
            <ul className="mt-5 space-y-1 text-sm text-pretty text-site-text-secondary">
              {inPaths.map(({ path, position }) => (
                <li key={path.slug}>
                  Step {position} of {path.steps.length} in{" "}
                  <Link
                    href={`/resources/paths/${path.slug}`}
                    className={cn(
                      "rounded-sm font-medium text-site-text underline decoration-site-accent/40 underline-offset-4 transition-colors hover:text-site-accent-text hover:decoration-site-accent",
                      focusRing,
                    )}
                  >
                    {path.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </header>

        {(resource.forWho ||
          resource.skipIf ||
          resource.prereqs.length > 0) && (
          <dl
            className={cn(
              surface,
              "mt-8 grid max-w-3xl gap-4 p-5 text-sm sm:grid-cols-3 sm:p-6",
            )}
          >
            {resource.forWho && <Fact label="Good for">{resource.forWho}</Fact>}
            {resource.skipIf && <Fact label="Skip if">{resource.skipIf}</Fact>}
            {resource.prereqs.length > 0 && (
              <Fact label="Before you start">
                {resource.prereqs.join(", ")}
              </Fact>
            )}
          </dl>
        )}
      </Container>

      <EditionLectures
        course={slug}
        editions={editions.map(
          ({ edition, lectures, general, byLecture, playlistUrl }) => ({
            id: edition.id,
            playable: Boolean(edition.playlist),
            playlistUrl,
            general,
            lectures: lectures.map(
              ({ id, title, speakers, durationSec, embeddable }, index) => ({
                id,
                title,
                speakers,
                durationSec,
                embeddable,
                materials: byLecture.get(index + 1) ?? [],
              }),
            ),
          }),
        )}
      />

      {(resource.note || resource.notes) && (
        <Container className="px-4 pb-16 sm:px-8">
          <section aria-labelledby="notes-heading" className="max-w-3xl">
            <h2
              id="notes-heading"
              className="font-display text-2xl font-semibold tracking-tight text-site-text"
            >
              My notes
            </h2>
            {resource.note && (
              <p className="mt-4 border-l-2 border-site-accent/40 pl-4 leading-relaxed text-pretty text-site-text italic">
                {resource.note}
              </p>
            )}
            {resource.notes && (
              <div
                className="prose mt-4 max-w-none dark:prose-invert prose-headings:font-display prose-headings:tracking-tight prose-headings:text-site-text dark:prose-headings:text-site-text prose-p:leading-relaxed prose-p:text-site-text-secondary dark:prose-p:text-site-text-secondary prose-a:text-site-accent-text dark:prose-strong:text-site-text prose-li:text-site-text-secondary dark:prose-li:text-site-text-secondary"
                // biome-ignore lint/security/noDangerouslySetInnerHtml: compiled from my own markdown at build time
                dangerouslySetInnerHTML={{ __html: resource.notes }}
              />
            )}
          </section>
        </Container>
      )}

      <Container className="px-4 pb-20 sm:px-8">
        <EndMark className="mb-12" />
        <Comments className="max-w-3xl" />
      </Container>
    </main>
  );
}

function Fact({ label, children }: { label: string; children: string }) {
  return (
    <div>
      <dt className="font-mono text-xs tracking-wider text-site-text-tertiary uppercase">
        {label}
      </dt>
      <dd className="mt-1 leading-relaxed text-pretty text-site-text-secondary">
        {children}
      </dd>
    </div>
  );
}
