import { ChevronDownIcon } from "@radix-ui/react-icons";
import { cn } from "@/lib/utils";
import type { TocItem } from "./toc";

/**
 * Collapsible table of contents for screens without the sticky side rail.
 * Native <details>, so it works without JavaScript.
 */
export default function MobileToc({
  items,
  className,
}: {
  items: TocItem[];
  className?: string;
}) {
  if (items.length === 0) return null;

  return (
    <details
      className={cn(
        "group mb-10 max-w-measure rounded-xl border border-site-border bg-site-card open:pb-2 dark:border-white/6",
        className,
      )}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent [&::-webkit-details-marker]:hidden">
        <span className="flex items-baseline gap-2.5">
          <span className="font-mono text-2xs font-medium tracking-[1.5px] text-site-text uppercase">
            On this page
          </span>
          <span className="font-mono text-2xs text-site-text-tertiary">
            {items.length} {items.length === 1 ? "section" : "sections"}
          </span>
        </span>
        <ChevronDownIcon className="size-4 text-site-text-tertiary transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <nav aria-label="Table of contents" className="px-4 pb-2">
        <ol className="flex flex-col border-t border-site-border pt-2">
          {items.map((item) => (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                className={cn(
                  "block rounded-sm py-1.5 text-sm leading-snug text-site-text-secondary transition-colors hover:text-site-accent-text focus-visible:outline-2 focus-visible:outline-site-accent",
                  item.level === 3 && "pl-4 text-[13px]",
                )}
              >
                {item.text}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </details>
  );
}
