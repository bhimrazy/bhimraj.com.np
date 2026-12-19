"use client";

import { ArrowUpIcon } from "@radix-ui/react-icons";
import { useEffect, useState } from "react";
import { type TocGroup, type TocItem, tocGroups } from "@/lib/toc";
import { cn } from "@/lib/utils";

export type { TocItem };

/** Offset below the fixed header at which a heading counts as "current". */
const ACTIVE_OFFSET = 140;

export function useActiveHeading(ids: string[]) {
  const [activeId, setActiveId] = useState<string>("");

  useEffect(() => {
    if (ids.length === 0) return;
    const headings = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    let frame = 0;
    const update = () => {
      frame = 0;
      let current = "";
      for (const el of headings) {
        if (el.getBoundingClientRect().top - ACTIVE_OFFSET > 0) break;
        current = el.id;
      }
      setActiveId(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [ids]);

  return activeId;
}

function GroupLinks({
  group,
  activeId,
}: {
  group: TocGroup;
  activeId: string;
}) {
  const link = (item: TocItem, hint?: number) => {
    const isActive = activeId === item.id;
    return (
      <li key={item.id}>
        <a
          href={`#${item.id}`}
          aria-current={isActive ? "location" : undefined}
          className={cn(
            "-ml-px block border-l-2 py-1.5 pr-2 text-[13px] leading-snug transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-site-accent motion-reduce:transition-none",
            item.level === 3 ? "pl-7" : "pl-4",
            isActive
              ? "border-site-accent font-medium text-site-text"
              : "border-transparent text-site-text-secondary hover:border-site-border-hover hover:text-site-text",
          )}
        >
          {item.text}
          {hint ? (
            <span className="ml-1.5 font-mono text-2xs font-normal text-site-text-tertiary">
              +{hint}
            </span>
          ) : null}
        </a>
      </li>
    );
  };

  return (
    <>
      {group.heading &&
        link(group.heading, group.open ? undefined : group.children.length)}
      {group.children.length > 0 && (
        <li
          className={cn(
            "grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none",
            group.open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
          )}
        >
          <ul className="min-h-0 overflow-hidden" inert={!group.open}>
            {group.children.map((c) => link(c))}
          </ul>
        </li>
      )}
    </>
  );
}

export default function Toc({ items }: { items: TocItem[] }) {
  const [ids] = useState(() => items.map((item) => item.id));
  const activeId = useActiveHeading(ids);

  if (items.length === 0) return null;

  return (
    <nav aria-label="Table of contents">
      <p className="mb-4 font-mono text-2xs font-medium tracking-[1.5px] text-site-text-tertiary uppercase">
        On this page
      </p>
      <ul className="flex flex-col border-l border-site-border">
        {tocGroups(items, activeId).map((group, i) => (
          <GroupLinks
            key={group.heading?.id ?? `lead-${i}`}
            group={group}
            activeId={activeId}
          />
        ))}
      </ul>
      <a
        href="#top"
        className="mt-6 inline-flex items-center gap-1.5 rounded-sm font-mono text-2xs tracking-[1.5px] text-site-text-secondary uppercase transition-colors hover:text-site-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-site-accent"
      >
        <ArrowUpIcon className="size-3" />
        Back to top
      </a>
    </nav>
  );
}
