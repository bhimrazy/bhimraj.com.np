import { ArrowLink } from "@/components/section-heading";
import {
  groupByYear,
  splitJourney,
  TIMELINE,
  type TimelineItem,
} from "./journey-data";
import { JourneyReveal } from "./journey-reveal";

/** How many of the newest entries stay visible before "Show full journey". */
const VISIBLE = 5;

export function Timeline() {
  const { recent, earlier } = splitJourney(TIMELINE, VISIBLE);
  const recentGroups = groupByYear(recent);
  const earlierGroups = groupByYear(earlier);
  // When a year straddles the cut, the collapsed part continues it without a
  // second heading.
  const continuesYear = earlierGroups[0]?.[0] === recentGroups.at(-1)?.[0];
  const oldest = earlier.at(-1)?.date ?? recent.at(-1)?.date ?? "";

  return (
    <div>
      <div className="flex flex-col gap-10">
        {recentGroups.map(([year, items]) => (
          <YearGroup key={year} year={year} items={items} />
        ))}
      </div>

      {earlier.length > 0 && (
        <JourneyReveal
          label={`Show full journey · ${earlier.length} earlier ${earlier.length === 1 ? "moment" : "moments"}, back to ${oldest}`}
        >
          {/* No gap here: the rail runs straight into the collapsed part, so
              spacing lives inside the list. */}
          <div className="flex flex-col gap-10">
            {earlierGroups.map(([year, items], i) => (
              <YearGroup
                key={year}
                year={year}
                items={items}
                headless={i === 0 && continuesYear}
                leading={i === 0 && !continuesYear}
              />
            ))}
          </div>
        </JourneyReveal>
      )}
    </div>
  );
}

function YearGroup({
  year,
  items,
  headless = false,
  leading = false,
}: {
  year: string;
  items: TimelineItem[];
  /** Continues the previous group's year: no heading, rail runs on. */
  headless?: boolean;
  /** First group after the fold that starts a new year. */
  leading?: boolean;
}) {
  return (
    <div className={leading ? "mt-10" : undefined}>
      {!headless && (
        <div className="mb-4 flex items-center gap-3">
          <span className="font-display text-site-text text-xl font-bold">
            {year}
          </span>
          <span className="bg-site-border h-px flex-1" />
        </div>
      )}

      <ol className="border-site-border relative ml-2 border-l">
        {items.map((item, i) => (
          <li
            key={item.title}
            className={
              headless && i === 0
                ? "relative pt-10 pb-10 pl-8 last:pb-0"
                : "relative pb-10 pl-8 last:pb-0"
            }
          >
            {/* Rail node: milestones get a bigger, ringed dot. */}
            {item.milestone ? (
              <span
                className={
                  headless && i === 0
                    ? "border-site-bg bg-site-accent ring-site-accent/20 absolute top-11 -left-[7px] size-3.5 rounded-full border-2 ring-4"
                    : "border-site-bg bg-site-accent ring-site-accent/20 absolute top-1 -left-[7px] size-3.5 rounded-full border-2 ring-4"
                }
              />
            ) : (
              <span
                className={
                  headless && i === 0
                    ? "border-site-border-hover bg-site-bg absolute top-11.5 -left-1.25 size-2.5 rounded-full border-2"
                    : "border-site-border-hover bg-site-bg absolute top-1.5 -left-1.25 size-2.5 rounded-full border-2"
                }
              />
            )}
            <span className="text-2xs text-site-accent-text font-mono font-medium tracking-[1px] uppercase">
              {item.date}
            </span>
            <h3
              className={
                item.milestone
                  ? "font-display text-site-text mt-1 text-lg font-semibold"
                  : "font-display text-site-text mt-1 text-base font-semibold"
              }
            >
              {item.title}
            </h3>
            <p className="text-site-text-secondary mt-1.5 max-w-2xl text-sm leading-relaxed">
              {item.body}
            </p>

            {item.quotes && item.quotes.length > 0 && (
              <div className="mt-3 flex max-w-2xl flex-col gap-2.5">
                {item.quotes.map((q) => (
                  <blockquote
                    key={q.author}
                    className="border-site-accent/20 border-l-site-accent bg-site-accent-subtle relative overflow-hidden rounded-lg border border-l-2 px-4 py-3"
                  >
                    <span
                      aria-hidden
                      className="font-display text-site-accent/15 pointer-events-none absolute top-0 right-2 text-5xl leading-none"
                    >
                      “
                    </span>
                    <p className="text-site-text relative text-sm leading-relaxed italic">
                      “{q.text}”
                    </p>
                    <footer className="text-2xs text-site-text-secondary relative mt-1.5 font-mono">
                      {q.author} · {q.role}
                    </footer>
                  </blockquote>
                ))}
              </div>
            )}

            {item.link && (
              <div className="mt-3">
                <ArrowLink href={item.link.href} external>
                  {item.link.label}
                </ArrowLink>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
