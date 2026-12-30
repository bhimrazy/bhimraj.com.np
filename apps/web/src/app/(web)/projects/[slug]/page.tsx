import { MDXContent } from "@content-collections/mdx/react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  StarFilledIcon,
} from "@radix-ui/react-icons";
import { allProjects } from "content-collections";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MobileToc from "@/components/blog/mobile-toc";
import ShareSidebar from "@/components/blog/share-sidebar";
import Toc from "@/components/blog/toc";
import { Chip } from "@/components/chip";
import { Container } from "@/components/container";
import ContactSection from "@/components/homepage/contact-section";
import { JsonLd } from "@/components/json-ld";
import { Pre } from "@/components/mdx/pre";
import { withUtm } from "@/components/projects/link-utils";
import { ProjectFacts } from "@/components/projects/project-facts";
import { ProjectHero } from "@/components/projects/project-hero";
import {
  getRepoStats,
  getSortedProjects,
  liveLabel,
} from "@/components/projects/projects";
import { ArrowLink, PageHeader } from "@/components/section-heading";
import { focusRing, surfaceInteractive } from "@/components/surface";
import { siteConfig } from "@/config/site";
import { formatCompact, formatShortDate } from "@/lib/format";
import {
  buildBreadcrumbJsonLd,
  buildSoftwareSourceCodeJsonLd,
} from "@/lib/structured-data";
import { projectHasToc } from "@/lib/toc";
import { cn } from "@/lib/utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = allProjects.find((p) => p._meta.path === slug);

  if (!project) {
    return { title: "Project not found" };
  }

  const projectURL = `/projects/${project._meta.path}`;
  const title = project.seoTitle ?? project.title;
  const description = project.seoDescription ?? project.description;

  return {
    title,
    description,
    alternates: { canonical: projectURL },
    keywords: project.tags,
    openGraph: {
      title,
      description,
      url: projectURL,
      siteName: siteConfig.author.name,
      type: "article",
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      site: siteConfig.author.handle,
      creator: siteConfig.author.handle,
    },
    robots: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  };
}

export function generateStaticParams() {
  return allProjects.map((project) => ({ slug: project._meta.path }));
}

export default async function ProjectDetail({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const projects = getSortedProjects();
  const index = projects.findIndex((p) => p._meta.path === slug);

  if (index === -1) {
    notFound();
  }

  const project = projects[index];
  const prev = projects[index - 1];
  const next = projects[index + 1];
  const stats = getRepoStats(project.githubLink);
  const showToc = projectHasToc(project.toc);
  const share = {
    title: project.tagline
      ? `${project.title}: ${project.tagline}`
      : project.title,
    url: `${siteConfig.url}/projects/${project._meta.path}`,
  };

  return (
    <main id="top">
      <JsonLd
        data={[
          buildSoftwareSourceCodeJsonLd({
            title: project.title,
            description: project.description,
            slug: project._meta.path,
            githubLink: project.githubLink,
            tags: project.tags,
            publishedAt: project.publishedAt,
            updatedAt: project.updatedAt,
          }),
          buildBreadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Projects", path: "/projects" },
            { name: project.title, path: `/projects/${project._meta.path}` },
          ]),
        ]}
      />
      <Container className="px-4 pt-28 pb-20 sm:px-8 sm:pt-32 sm:pb-24">
        {/* Same grid as blog posts: equal side rails keep the page centred. */}
        <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,var(--container-measure))_minmax(0,1fr)] xl:gap-12">
          {showToc && (
            <aside className="hidden xl:block">
              <div className="sticky top-28 ml-auto max-w-52">
                <Toc items={project.toc} />
              </div>
            </aside>
          )}

          <div className="mx-auto w-full max-w-measure min-w-0 xl:col-start-2 xl:mx-0">
            <Link
              href="/projects"
              className={cn(
                "-mt-3 mb-7 inline-flex items-center gap-1.5 rounded-sm py-3 text-sm text-site-text-secondary transition-colors hover:text-site-text",
                focusRing,
              )}
            >
              <ChevronLeftIcon className="size-4" aria-hidden />
              All projects
            </Link>

            <PageHeader
              eyebrow={project.category}
              title={project.title}
              tagline={project.tagline}
              description={project.description}
            >
              <ProjectFacts facts={project.facts} />

              <p
                className={cn(
                  "flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-xs text-site-text-tertiary",
                  project.facts.length > 0 ? "mt-4" : "mt-6",
                )}
              >
                <time dateTime={project.publishedAt}>
                  {formatShortDate(project.publishedAt)}
                </time>
                {stats && (
                  <>
                    <span className="flex items-center gap-1.5 font-semibold text-site-accent-text">
                      <StarFilledIcon className="size-3.5" aria-hidden />
                      {formatCompact(stats.stars)} stars
                    </span>
                    <span>{formatCompact(stats.forks)} forks</span>
                  </>
                )}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                {project.liveLink && (
                  <a
                    href={withUtm(project.liveLink)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      "inline-flex h-10 items-center gap-1.5 rounded-lg bg-site-accent px-4 text-sm font-semibold text-site-on-accent transition-colors hover:bg-site-accent/85",
                      focusRing,
                    )}
                  >
                    {liveLabel(project)} <span aria-hidden>↗</span>
                  </a>
                )}
                {project.githubLink && (
                  <ArrowLink href={withUtm(project.githubLink)} external>
                    View on GitHub
                  </ArrowLink>
                )}
              </div>

              {project.tags.length > 0 && (
                <ul className="mt-6 flex flex-wrap gap-1.5">
                  {project.tags.map((tag) => (
                    <li key={tag}>
                      <Chip tone="neutral">{tag}</Chip>
                    </li>
                  ))}
                </ul>
              )}
            </PageHeader>

            <ProjectHero project={project} />

            {showToc && <MobileToc items={project.toc} className="xl:hidden" />}

            <div className="prose max-w-none overflow-hidden text-[1.0625rem] wrap-break-word whitespace-normal dark:prose-invert prose-headings:scroll-mt-6 prose-headings:font-display prose-headings:font-bold prose-headings:tracking-tight dark:prose-headings:text-site-text prose-h2:text-2xl prose-h3:text-xl prose-p:leading-relaxed prose-p:text-site-text-secondary dark:prose-p:text-site-text-secondary prose-a:text-site-accent-text prose-a:no-underline hover:prose-a:underline prose-blockquote:border-l-site-accent prose-blockquote:not-italic dark:prose-strong:text-site-text prose-code:rounded prose-code:px-1.5 prose-code:py-0.5 prose-code:font-mono prose-code:text-[13px] prose-code:before:content-none prose-code:after:content-none dark:prose-code:text-site-text prose-pre:rounded-xl prose-pre:border prose-pre:text-[13px] dark:prose-pre:border-site-border prose-li:text-site-text-secondary dark:prose-li:text-site-text-secondary prose-img:rounded-xl prose-img:border dark:prose-img:border-site-border">
              <MDXContent code={project.mdx} components={{ pre: Pre }} />
            </div>

            {/* xl+ has the sticky share rail beside the page instead. */}
            <div className="mt-12 xl:hidden">
              <ShareSidebar {...share} orientation="horizontal" />
            </div>

            {(prev || next) && (
              <nav
                aria-label="More projects"
                className="mt-14 grid grid-cols-1 gap-3 border-t border-site-border pt-8 sm:grid-cols-2"
              >
                {prev && (
                  <Link
                    href={`/projects/${prev._meta.path}`}
                    className={cn(
                      surfaceInteractive,
                      "group flex flex-col rounded-xl px-5 py-4",
                      !next && "sm:col-span-2",
                      focusRing,
                    )}
                  >
                    <span className="mb-1 inline-flex items-center gap-1 font-mono text-2xs tracking-[0.5px] text-site-text-tertiary uppercase">
                      <ChevronLeftIcon className="size-3" aria-hidden />
                      Previous
                    </span>
                    <span className="font-display text-sm font-semibold text-site-text transition-colors group-hover:text-site-accent-text">
                      {prev.title}
                    </span>
                  </Link>
                )}
                {next && (
                  <Link
                    href={`/projects/${next._meta.path}`}
                    className={cn(
                      surfaceInteractive,
                      "group flex flex-col rounded-xl px-5 py-4 text-right sm:items-end",
                      prev ? "sm:col-start-2" : "sm:col-span-2",
                      focusRing,
                    )}
                  >
                    <span className="mb-1 inline-flex items-center gap-1 font-mono text-2xs tracking-[0.5px] text-site-text-tertiary uppercase">
                      Next
                      <ChevronRightIcon className="size-3" aria-hidden />
                    </span>
                    <span className="font-display text-sm font-semibold text-site-text transition-colors group-hover:text-site-accent-text">
                      {next.title}
                    </span>
                  </Link>
                )}
              </nav>
            )}
          </div>

          <aside className="hidden xl:block">
            <div className="sticky top-28 w-fit">
              <ShareSidebar {...share} />
            </div>
          </aside>
        </div>
      </Container>
      <ContactSection />
    </main>
  );
}
