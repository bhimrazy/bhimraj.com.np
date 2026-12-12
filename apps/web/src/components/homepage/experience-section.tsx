import { Container } from "@/components/container";
import { ArrowLink, SectionHeading } from "@/components/section-heading";
import { surface } from "@/components/surface";
import { cn } from "@/lib/utils";
import { CompanyLogo, LOGOS } from "./company-logo";
import { THREADS } from "./data";
import { OssBreakdown } from "./oss-breakdown";

/** "https://www.fetch.ly/" → "fetch.ly", for the link under each card. */
const hostOf = (href: string) => new URL(href).host.replace(/^www\./, "");

/** Optical sizing: the Lightning mark carries a tagline, so it needs more height. */
const LOGO_SIZE = {
  fetchly: "h-6",
  lightning: "h-8",
  stablecluster: "h-5.5",
} as const;

/** Experience lists the three roles held at organisations, each with a logo. */
const EXPERIENCE = THREADS.flatMap((t) =>
  t.logo ? [{ ...t, logo: t.logo }] : [],
);
type Role = (typeof EXPERIENCE)[number];

function Mark({ role }: { role: Role }) {
  return (
    <CompanyLogo
      logo={LOGOS[role.logo]}
      company={role.org}
      className={LOGO_SIZE[role.logo]}
    />
  );
}

export default function ExperienceSection() {
  return (
    <section id="experience" className="scroll-mt-20 py-20 sm:py-24">
      <Container className="px-4 sm:px-8">
        <SectionHeading
          index="01"
          eyebrow="Work"
          title="Experience"
          description="Products, open source, and infrastructure."
        />

        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {EXPERIENCE.map((thread, i) => {
            return (
              <li
                key={thread.key}
                className={cn(
                  surface,
                  "flex flex-col p-5 sm:p-7",
                  // md: the first role gets its own row, the other two share the next.
                  i === 0 && "md:col-span-2 lg:col-span-1",
                )}
              >
                <div className="flex h-8 items-center">
                  <Mark role={thread} />
                </div>
                <p className="font-display text-site-text mt-6 text-[26px] font-bold tracking-tight sm:text-[28px]">
                  Since {thread.since}
                </p>
                <div className="mt-4">
                  <h3 className="font-display text-site-text text-xl leading-snug font-semibold tracking-tight">
                    {thread.verb}
                  </h3>
                  <p className="text-site-text-secondary mt-1 text-sm text-pretty">
                    {thread.role} at {thread.org}
                  </p>
                </div>

                <div className="mt-4 flex flex-1 flex-col">
                  <p className="text-site-text-secondary flex-1 text-sm leading-relaxed text-pretty">
                    {thread.line}
                  </p>
                  {"highlight" in thread && (
                    <p className="bg-site-accent-subtle text-site-text mt-4 flex items-start gap-2 rounded-lg px-3 py-2 text-xs leading-snug">
                      <span aria-hidden className="text-site-accent">
                        ✦
                      </span>
                      {thread.highlight}
                    </p>
                  )}
                  <div className="mt-5">
                    <ArrowLink href={thread.orgHref} external>
                      {hostOf(thread.orgHref)}
                    </ArrowLink>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <OssBreakdown />
      </Container>
    </section>
  );
}
