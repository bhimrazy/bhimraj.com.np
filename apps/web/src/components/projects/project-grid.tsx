"use client";

import { GitHubLogoIcon, StarFilledIcon } from "@radix-ui/react-icons";
import Link from "next/link";
import { type ReactNode, useMemo, useState } from "react";
import { Chip } from "@/components/chip";
import { focusRing, surfaceInteractive } from "@/components/surface";
import { formatCompact, formatShortDate } from "@/lib/format";
import type { Project } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { RepoStats } from "./projects";

export type ProjectCardData = {
  slug: string;
  title: string;
  description: string;
  publishedAt: string;
  tags: string[];
  category: Project["category"];
  featured: boolean;
  /** Already UTM-tagged. */
  githubLink?: string;
  liveLink?: string;
  liveLabel: string;
  stats: RepoStats | null;
  /** Rendered on the server, so the client never computes the geometry. */
  cover: ReactNode;
};

const ALL = "All";

export function ProjectGrid({ projects }: { projects: ProjectCardData[] }) {
  const categories = useMemo(
    () => [ALL, ...new Set(projects.map((p) => p.category))],
    [projects],
  );
  const [active, setActive] = useState(ALL);

  const visible =
    active === ALL ? projects : projects.filter((p) => p.category === active);
  const count = `${visible.length} ${visible.length === 1 ? "project" : "projects"}`;

  return (
    <div>
      <fieldset className="mb-8 min-w-0 border-0 p-0">
        <legend className="sr-only">Filter projects by category</legend>
        {/* One scrolling row on mobile; py-1 keeps the focus ring unclipped. */}
        <div className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {categories.map((category) => {
            const isActive = category === active;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setActive(category)}
                aria-pressed={isActive}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-1.5 font-mono text-[12px] whitespace-nowrap transition-colors",
                  focusRing,
                  isActive
                    ? "bg-site-accent text-site-on-accent"
                    : "border border-site-border bg-site-card text-site-text-secondary hover:border-site-border-hover hover:text-site-text",
                )}
              >
                {category}
              </button>
            );
          })}
        </div>
      </fieldset>

      <p aria-live="polite" className="sr-only">
        {active === ALL ? count : `${count} in ${active}`}
      </p>
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {visible.map((project, i) => {
          const lead = i === 0 && project.featured;
          return (
            <li
              key={project.slug}
              className={cardSpan(i, visible.length, visible[0]?.featured)}
            >
              <ProjectCard project={project} lead={lead} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Column spans that leave no ragged last row. The featured lead fills the md
 * row, and 2 or 3 of the 3 lg columns, whichever ends the grid full. Any
 * other gap goes to the last card, which stretches over the rest of its row.
 */
function cardSpan(i: number, count: number, hasLead = false) {
  if (hasLead && i === 0) {
    const lg =
      (count + 1) % 3 === 0
        ? "lg:col-span-2"
        : (count + 2) % 3 === 0
          ? "lg:col-span-3"
          : "lg:col-span-1";
    return cn("md:col-span-2", lg);
  }
  if (i !== count - 1) return undefined;
  const md = (count + (hasLead ? 1 : 0)) % 2 === 1 && "md:col-span-2";
  // With a lead the lg rows already end full; without one, stretch the last card.
  const lgRest = hasLead ? 0 : count % 3;
  const lg =
    lgRest === 1
      ? "lg:col-span-3"
      : lgRest === 2
        ? "lg:col-span-2"
        : "lg:col-span-1";
  return cn(md, lg);
}

/** The title is a stretched link, so the GitHub and live links can sit inside without nesting <a>. */
function ProjectCard({
  project,
  lead,
}: {
  project: ProjectCardData;
  lead: boolean;
}) {
  return (
    <article className={cn(surfaceInteractive, "group flex h-full flex-col")}>
      {project.cover}

      <div className="flex flex-1 flex-col p-6">
        <p className="flex items-center justify-between gap-x-3 font-mono text-2xs">
          <Chip className="block min-w-0 truncate">{project.category}</Chip>
          <span className="whitespace-nowrap text-site-text-tertiary">
            {project.featured
              ? "Featured"
              : formatShortDate(project.publishedAt)}
          </span>
        </p>

        <div className="mt-4 flex items-start justify-between gap-4">
          <h2
            className={cn(
              "font-display leading-snug font-semibold tracking-tight text-pretty text-site-text",
              lead ? "text-2xl sm:text-[28px]" : "text-lg",
            )}
          >
            <Link
              href={`/projects/${project.slug}`}
              className="rounded-sm after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-site-accent"
            >
              {project.title}
            </Link>
          </h2>
          <span
            aria-hidden
            className="text-sm text-site-accent-text transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
          >
            →
          </span>
        </div>
        <p
          className={cn(
            "mt-2 leading-relaxed text-pretty text-site-text-secondary",
            lead ? "max-w-xl" : "line-clamp-3 text-sm",
          )}
        >
          {project.description}
        </p>

        <ul className="mt-4 mb-5 flex flex-wrap gap-1.5">
          {project.tags.map((tag) => (
            <li key={tag}>
              <Chip tone="neutral">{tag}</Chip>
            </li>
          ))}
        </ul>

        <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-site-border/60 pt-4 text-xs text-site-text-tertiary dark:border-white/5">
          {lead && project.stats && (
            <>
              <span className="flex items-center gap-1.5 font-semibold text-site-accent-text">
                <StarFilledIcon className="size-3.5" aria-hidden />
                {formatCompact(project.stats.stars)} stars
              </span>
              <span>{formatCompact(project.stats.forks)} forks</span>
            </>
          )}
          {/* z-10 lifts these above the title's stretched link. */}
          <span className="relative z-10 ml-auto flex flex-wrap items-center justify-end gap-2">
            {project.githubLink && (
              <a
                href={project.githubLink}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-lg px-2 font-mono text-site-text-secondary transition-colors hover:text-site-text",
                  focusRing,
                )}
              >
                <GitHubLogoIcon className="size-3.5" aria-hidden />
                GitHub
              </a>
            )}
            {project.liveLink && (
              <a
                href={project.liveLink}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors",
                  focusRing,
                  lead
                    ? "bg-site-accent px-3.5 text-site-on-accent hover:bg-site-accent/85"
                    : "px-2 text-site-accent-text hover:text-site-accent-hover",
                )}
              >
                {project.liveLabel} <span aria-hidden>↗</span>
              </a>
            )}
          </span>
        </div>
      </div>
    </article>
  );
}
