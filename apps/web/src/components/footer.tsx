import { getSnapshotMeta } from "@bhimrazy/github";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { Container } from "@/components/container";
import { NAV_LINKS } from "@/components/header/nav-links";
import { blog } from "@/config/blog";
import { siteConfig } from "@/config/site";
import { formatShortDate } from "@/lib/format";

const REPO_URL = `${siteConfig.links.github}/bhimraj.com.np`;

const CONNECT_LINKS = [
  { label: "GitHub", href: siteConfig.links.github },
  { label: "LinkedIn", href: siteConfig.links.linkedin },
  { label: "X / Twitter", href: siteConfig.links.twitter },
  { label: "YouTube", href: siteConfig.links.youtube },
  { label: "RSS feed", href: blog.feed.path },
];

const linkClass =
  "rounded-sm text-site-text-secondary text-sm transition-colors hover:text-site-text focus-visible:outline-2 focus-visible:outline-site-accent focus-visible:outline-offset-2";

function ColumnLabel({ children }: { children: string }) {
  return (
    <p className="mb-1 font-mono text-2xs font-medium tracking-widest text-site-text-tertiary uppercase">
      {children}
    </p>
  );
}

export default async function Footer() {
  "use cache";
  cacheLife("days");

  const year = new Date().getFullYear();
  const { generatedAt } = getSnapshotMeta();

  return (
    <footer className="mt-auto border-t border-site-border/60 dark:border-white/4">
      {/* Phones: room so the chat launcher clears the last line. */}
      <Container className="pt-14 pb-24 sm:pb-14">
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 md:grid-cols-[1.6fr_1fr_1fr]">
          {/* Brand + contact */}
          <div className="col-span-2 max-w-sm md:col-span-1">
            <p className="font-display text-lg font-semibold text-site-text">
              Bhimraj Yadav
            </p>
            <p className="mt-2 text-sm leading-relaxed text-pretty text-site-text-secondary">
              Software engineer based in Kathmandu, Nepal. Products, open
              source, infrastructure, and research.
            </p>
            {/* Plain <a>: next/link would swallow the chat click. */}
            <a
              href="/#contact"
              data-open-chat=""
              className="mt-5 inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-site-accent-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent"
            >
              Get in touch <span aria-hidden>→</span>
            </a>
          </div>

          <nav aria-label="Footer" className="flex flex-col gap-2.5">
            <ColumnLabel>Pages</ColumnLabel>
            <Link href="/" className={linkClass}>
              Home
            </Link>
            {NAV_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className={linkClass}>
                {link.label}
              </Link>
            ))}
            <Link href="/research" className={linkClass}>
              Research
            </Link>
          </nav>

          <div className="flex flex-col gap-2.5">
            <ColumnLabel>Connect</ColumnLabel>
            {CONNECT_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-site-border/60 pt-6 text-xs text-site-text-secondary sm:flex-row sm:items-center sm:justify-between dark:border-white/4">
          <span>© {year} Bhimraj Yadav</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="size-1.5 rounded-full bg-site-accent/70"
              />
              {/* Sitewide sync date: nosnippet and no <time>, or Google shows it as the page date. */}
              <span data-nosnippet>
                GitHub data synced {formatShortDate(generatedAt)}
              </span>
            </span>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-sm transition-colors hover:text-site-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent"
            >
              Source on GitHub ↗
            </a>
          </div>
        </div>
      </Container>
    </footer>
  );
}
