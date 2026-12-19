import Link from "next/link";
import { withUtm } from "@/lib/hero-chips";
import { cn } from "@/lib/utils";
import type { NowItem } from "./data";

const chip =
  "group inline-flex items-center gap-2 rounded-full border border-site-border bg-site-card/70 py-1.5 pr-3 pl-3.5 text-[13px] backdrop-blur-sm transition-colors hover:border-site-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent dark:border-white/8";

/** One hero chip. Outside links are the owner's own products, so they keep the referrer and carry UTM tags. */
export function HeroChip({
  item,
  className,
}: {
  item: Required<NowItem>;
  className?: string;
}) {
  const external = item.href.startsWith("http");
  const content = (
    <>
      <span className="font-medium text-site-text">{item.text}</span>
      <span aria-hidden className="text-site-text-tertiary">
        ·
      </span>
      <span className="text-site-text-secondary">{item.note}</span>
      <span
        aria-hidden
        className="text-site-accent-text transition-transform group-hover:translate-x-0.5"
      >
        {external ? "↗" : "→"}
      </span>
    </>
  );
  return external ? (
    <a
      href={withUtm(item.href, "home_hero")}
      target="_blank"
      rel="noopener"
      className={cn(chip, className)}
    >
      {content}
    </a>
  ) : (
    <Link href={item.href} className={cn(chip, className)}>
      {content}
    </Link>
  );
}
