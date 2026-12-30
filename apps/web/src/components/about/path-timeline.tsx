import { ArrowLink } from "@/components/section-heading";
import { PATH } from "./data";

export function PathTimeline() {
  return (
    <ol className="flex flex-col gap-7 border-l border-site-border pl-6 dark:border-white/8">
      {PATH.map((entry) => (
        <li
          key={entry.title}
          className="relative grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-[88px_minmax(0,1fr)]"
        >
          <span
            aria-hidden
            className="absolute top-1.5 -left-7.25 size-2.5 rounded-full border-2 border-site-bg bg-site-accent"
          />
          <p className="font-mono text-[11px] leading-6 font-medium tracking-[1px] text-site-accent-text uppercase">
            {entry.date}
          </p>
          <div>
            <h3 className="font-display text-base font-semibold text-site-text">
              {entry.title}
            </h3>
            {entry.body && (
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-pretty text-site-text-secondary">
                {entry.body}
              </p>
            )}
            {entry.link && (
              <ArrowLink href={entry.link.href} className="mt-2">
                {entry.link.label}
              </ArrowLink>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
