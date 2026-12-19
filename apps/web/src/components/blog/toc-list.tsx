import { Fragment } from "react";
import { type TocItem, tocGroups } from "@/lib/toc";
import { cn } from "@/lib/utils";

/**
 * The grouped entries, shared by the side rail and the phone menus. Each h2
 * owns a nested list of its h3s; a closed one is `invisible` so Tab skips
 * it. Without JavaScript nothing tracks the reader, so every group shows
 * (`scripting: none`); CSS rather than state, so the server HTML matches.
 * "rail" marks the current entry with a left border; "menu" is plain rows.
 */
export default function TocList({
  items,
  activeId,
  variant,
  onNavigate,
  className,
}: {
  items: TocItem[];
  activeId: string;
  variant: "rail" | "menu";
  onNavigate?: (id: string) => void;
  className?: string;
}) {
  const link = (item: TocItem, hint?: number) => {
    const isActive = activeId === item.id;
    return (
      <a
        href={`#${item.id}`}
        aria-current={isActive ? "location" : undefined}
        onClick={() => onNavigate?.(item.id)}
        className={cn(
          "block leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-site-accent motion-reduce:transition-none",
          variant === "rail"
            ? "-ml-px border-l-2 py-1.5 pr-2 text-[13px] duration-150 focus-visible:-outline-offset-2"
            : "rounded-sm py-2 text-sm",
          variant === "rail" && (item.level === 3 ? "pl-7" : "pl-4"),
          variant === "menu" && item.level === 3 && "pl-4 text-[13px]",
          isActive
            ? cn(
                "font-medium",
                variant === "rail"
                  ? "border-site-accent text-site-text"
                  : "text-site-accent-text",
              )
            : cn(
                "text-site-text-secondary",
                variant === "rail"
                  ? "border-transparent hover:border-site-border-hover hover:text-site-text"
                  : "hover:text-site-accent-text",
              ),
        )}
      >
        {item.text}
        {hint ? (
          <span
            aria-hidden="true"
            className="ml-1.5 font-mono text-2xs font-normal text-site-text-tertiary [@media(scripting:none)]:hidden"
          >
            +{hint}
          </span>
        ) : null}
      </a>
    );
  };

  return (
    <ul className={cn("flex flex-col", className)}>
      {tocGroups(items, activeId).map((group) => {
        if (!group.heading) {
          return (
            <Fragment key={`lead-${group.children[0].id}`}>
              {group.children.map((c) => (
                <li key={c.id}>{link(c)}</li>
              ))}
            </Fragment>
          );
        }
        return (
          <li key={group.heading.id}>
            {link(
              group.heading,
              group.open ? undefined : group.children.length,
            )}
            {group.children.length > 0 && (
              <div
                className={cn(
                  "grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none [@media(scripting:none)]:grid-rows-[1fr]",
                  group.open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                )}
              >
                <ul
                  className={cn(
                    "min-h-0 overflow-hidden transition-[visibility] duration-200 motion-reduce:transition-none [@media(scripting:none)]:visible",
                    !group.open && "invisible",
                  )}
                >
                  {group.children.map((c) => (
                    <li key={c.id}>{link(c)}</li>
                  ))}
                </ul>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
