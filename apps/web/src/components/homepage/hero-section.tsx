import Image from "next/image";
import { Container } from "@/components/container";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import AuroraBg from "./aurora-bg";
import { LATEST, PERSON } from "./data";

/*
 * Identity first: no org or project names in the headline or lede; the
 * cards in 01 carry the detail. No numbers up here: they live next to the
 * work they describe.
 */
export default function HeroSection() {
  return (
    <section className="relative overflow-hidden pt-24 pb-20 sm:pt-36 sm:pb-24 lg:flex lg:min-h-[min(100svh,56rem)] lg:items-center lg:pt-36 lg:pb-20">
      {/* Backdrop: a warm glow, and the slow aurora waves (they fade out at the bottom). */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="from-site-accent-subtle absolute inset-0 bg-radial-[ellipse_at_80%_0%] via-transparent to-transparent" />
        <AuroraBg />
      </div>

      <Container className="relative w-full px-4 sm:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[1fr_280px] lg:gap-16">
          <div>
            {/* Mobile identity: small avatar instead of the portrait */}
            <div className="mb-6 flex items-center gap-3 lg:hidden">
              <Image
                src={PERSON.avatar}
                alt=""
                width={52}
                height={52}
                sizes="52px"
                className="border-site-border size-13 rounded-full border object-cover"
              />
              <div className="leading-tight">
                <p className="font-display text-site-text font-semibold">
                  {PERSON.name}
                </p>
                <p className="text-site-text-tertiary mt-0.5 font-mono text-xs">
                  {PERSON.role} · {PERSON.city}
                </p>
              </div>
            </div>

            <h1 className="font-display text-site-text mb-6 text-[34px] leading-[1.08] font-bold tracking-tight text-balance sm:text-5xl sm:leading-[1.05] lg:text-[50px] xl:text-[54px]">
              I build products,{" "}
              <span className="text-site-text-secondary xl:block">
                and the tools developers use to build them.
              </span>
            </h1>

            <p className="text-site-text-secondary mb-8 max-w-2xl text-base leading-relaxed text-pretty sm:mb-9 sm:text-[17px]">
              I&apos;m a software engineer based in Kathmandu, Nepal. Most days
              I&apos;m designing systems and shipping features with my team,
              contributing to open source, or experimenting with LLMs and
              agents, and I write about what I learn along the way.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#experience"
                className={cn(
                  buttonVariants({
                    className:
                      "h-10 rounded-lg border-0 bg-site-accent px-4 font-semibold text-site-on-accent hover:bg-site-accent/85 focus-visible:ring-2 focus-visible:ring-site-accent focus-visible:ring-offset-2 focus-visible:ring-offset-site-bg sm:px-6",
                  }),
                )}
              >
                What I&apos;m working on
                <span aria-hidden>↓</span>
              </a>
              <a
                href="#contact"
                data-open-chat=""
                className={cn(
                  buttonVariants({
                    variant: "outline",
                    className:
                      "h-10 rounded-lg px-4 font-semibold text-site-text focus-visible:ring-2 focus-visible:ring-site-accent sm:px-6",
                  }),
                )}
              >
                Get in touch
              </a>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-2.5">
              <span className="text-2xs text-site-text-tertiary flex items-center gap-2 font-mono tracking-[1.2px] uppercase">
                <span
                  aria-hidden
                  className="bg-site-success motion-safe:animate-pulse-dot size-1.5 rounded-full"
                />
                New
              </span>
              <ul className="flex flex-wrap gap-2">
                {LATEST.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group border-site-border bg-site-card/70 hover:border-site-accent/40 focus-visible:outline-site-accent inline-flex items-center gap-2 rounded-full border py-1.5 pr-3 pl-3.5 text-[13px] backdrop-blur-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 dark:border-white/8"
                    >
                      <span className="text-site-text font-medium">
                        {item.text}
                      </span>
                      <span aria-hidden className="text-site-text-tertiary">
                        ·
                      </span>
                      <span className="text-site-text-secondary">
                        {item.note}
                      </span>
                      <span
                        aria-hidden
                        className="text-site-accent-text transition-transform group-hover:translate-x-0.5"
                      >
                        ↗
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Desktop portrait */}
          <div className="relative hidden lg:block">
            <div
              aria-hidden
              className="bg-site-accent-subtle absolute -inset-6 rounded-3xl blur-2xl"
            />
            <div className="border-site-border relative h-82.5 w-67 overflow-hidden rounded-2xl border shadow-2xl/30">
              <Image
                src={PERSON.portrait}
                alt={PERSON.name}
                fill
                className="object-cover"
                // Eager, not preloaded: a preload ignores that it's hidden below lg.
                loading="eager"
                fetchPriority="high"
                sizes="268px"
              />
              <div
                aria-hidden
                className="to-site-bg absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-b from-transparent opacity-50"
              />
            </div>
            <div className="border-site-border bg-site-card/90 absolute -right-4 -bottom-4 rounded-xl border px-4 py-3 backdrop-blur-md">
              <p className="font-display text-site-text text-[15px] leading-tight font-semibold">
                {PERSON.name}
              </p>
              <p className="text-2xs text-site-text-tertiary mt-1 font-mono">
                From Lahan · based in{" "}
                <span className="text-site-accent-text font-semibold">
                  Kathmandu
                </span>
                , Nepal
              </p>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
