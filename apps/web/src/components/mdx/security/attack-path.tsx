import { cn } from "@/lib/utils";

export type StationId = "device" | "deps" | "ci" | "prod";

type Incident = { name: string[]; date: string };

type Station = {
  id: StationId;
  name: string;
  chapter: number;
  /** What lives here; one line each on desktop, joined on phones. */
  parts: string[];
  incidents: Incident[];
};

/** The four stops a change passes, each matching a chapter of the post. */
const STATIONS: Station[] = [
  {
    id: "device",
    name: "Your device",
    chapter: 1,
    parts: ["editor, terminal,", "AI agents"],
    incidents: [
      { name: ["Binance"], date: "Oct 2026" },
      { name: ["Claude Code", "in Cursor"], date: "Oct 2026" },
      { name: ["LiteLLM"], date: "Oct 2026" },
      { name: ["Nx Console"], date: "May 2026" },
    ],
  },
  {
    id: "deps",
    name: "Dependencies",
    chapter: 4,
    parts: ["npm, PyPI,", "extensions"],
    incidents: [
      { name: ["axios"], date: "Mar 2026" },
      { name: ["chalk, debug"], date: "Sep 2025" },
      { name: ["Shai-Hulud"], date: "Nov 2025" },
      { name: ["postmark-mcp"], date: "Sep 2025" },
    ],
  },
  {
    id: "ci",
    name: "GitHub and CI",
    chapter: 5,
    parts: ["accounts,", "Actions"],
    incidents: [
      { name: ["1Password"], date: "Nov 2026" },
      { name: ["wfx-loot"], date: "Nov 2026" },
      { name: ["TanStack"], date: "May 2026" },
      { name: ["tj-actions"], date: "Mar 2025" },
    ],
  },
  {
    id: "prod",
    name: "Production",
    chapter: 6,
    parts: ["servers,", "platforms"],
    incidents: [
      { name: ["NGINX2Root"], date: "Nov 2026" },
      { name: ["Black October"], date: "Oct 2026" },
    ],
  },
];

/** 20×20 stroke glyphs, one per station. */
const ICON: Record<StationId, string> = {
  device: "M4 4.5h12v8H4zM1.5 15.5h17",
  deps: "M10 2.5l6.5 3.5v8L10 17.5 3.5 14V6zM3.5 6L10 9.5 16.5 6M10 9.5v8",
  ci: "M15.5 7A6 6 0 1 0 16 12M16 3.5V7h-3.5M8.5 7.5v5l4-2.5z",
  prod: "M3 3.5h14v5H3zM3 11.5h14v5H3zM6 6h.01M6 14h.01",
};

const EVERYWHERE =
  "Chapters 2 and 3, secrets and AI agents, apply at every stop.";

const TITLE = `Four stops a change passes from your device to production, each with real incidents: ${STATIONS.map(
  (s) =>
    `${s.name} (chapter ${s.chapter}): ${s.incidents.map((i) => i.name.join(" ")).join(", ")}`,
).join("; ")}. ${EVERYWHERE}`;

const NODE = 40;
/** Line height for 12px text. */
const LINE = 15;
const TAG_PAD = 8;

const tagHeight = (i: Incident) => TAG_PAD * 2 + (i.name.length + 1) * LINE - 3;

function Icon({ id, x, y }: { id: StationId; x: number; y: number }) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={NODE}
        height={NODE}
        rx={10}
        strokeWidth={1}
        className="fill-site-card stroke-site-border-hover"
      />
      <path
        d={ICON[id]}
        transform={`translate(${x + 10} ${y + 10})`}
        fill="none"
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-site-text-secondary"
      />
    </g>
  );
}

function Tag({
  incident,
  x,
  y,
  width,
}: {
  incident: Incident;
  x: number;
  y: number;
  width: number;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={tagHeight(incident)}
        rx={6}
        className="fill-site-bg-secondary stroke-site-border"
        strokeWidth={1}
      />
      {incident.name.map((line, i) => (
        <text
          key={line}
          x={x + 9}
          y={y + TAG_PAD + 11 + i * LINE}
          className="fill-site-text font-mono text-xs"
        >
          {line}
        </text>
      ))}
      <text
        x={x + 9}
        y={y + TAG_PAD + 11 + incident.name.length * LINE}
        className="fill-site-text-tertiary font-mono text-xs"
      >
        {incident.date}
      </text>
    </g>
  );
}

/* Desktop: left to right. 580 wide so 12px labels draw at 12px or more. */
const DW = 580;
const COL = DW / STATIONS.length;
const TAGS_TOP = 150;
const TAG_GAP = 8;
const TAGS_BOTTOM =
  TAGS_TOP +
  Math.max(
    ...STATIONS.map((s) =>
      s.incidents.reduce((h, i) => h + tagHeight(i) + TAG_GAP, 0),
    ),
  );
const DH = TAGS_BOTTOM + 30;

function Horizontal() {
  return (
    <svg
      viewBox={`0 -2 ${DW} ${DH + 2}`}
      className="hidden h-auto w-full sm:block"
    >
      <title>{TITLE}</title>
      {STATIONS.slice(1).map((s, i) => {
        const x1 = (i + 0.5) * COL + NODE / 2 + 10;
        const x2 = (i + 1.5) * COL - NODE / 2 - 10;
        return (
          <path
            key={s.id}
            d={`M${x1} 20H${x2}M${x2 - 5} 16l5 4-5 4`}
            fill="none"
            strokeWidth={1}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="stroke-site-text-tertiary"
          />
        );
      })}
      {STATIONS.map((s, col) => {
        const cx = (col + 0.5) * COL;
        let y = TAGS_TOP;
        return (
          <g key={s.id}>
            <Icon id={s.id} x={cx - NODE / 2} y={0} />
            <text
              x={cx}
              y={NODE + 24}
              textAnchor="middle"
              className="fill-site-text font-display text-base font-medium"
            >
              {s.name}
            </text>
            <text
              x={cx}
              y={NODE + 42}
              textAnchor="middle"
              className="fill-site-accent-text font-mono text-xs"
            >
              Chapter {s.chapter}
            </text>
            {s.parts.map((p, i) => (
              <text
                key={p}
                x={cx}
                y={NODE + 62 + i * LINE}
                textAnchor="middle"
                className="fill-site-text-secondary font-mono text-xs"
              >
                {p}
              </text>
            ))}
            {s.incidents.map((inc) => {
              const top = y;
              y += tagHeight(inc) + TAG_GAP;
              return (
                <Tag
                  key={inc.name.join(" ")}
                  incident={inc}
                  x={cx - COL / 2 + 8}
                  y={top}
                  width={COL - 16}
                />
              );
            })}
          </g>
        );
      })}
      <text
        x={DW / 2}
        y={DH - 6}
        textAnchor="middle"
        className="fill-site-text-secondary font-mono text-xs"
      >
        {EVERYWHERE}
      </text>
    </svg>
  );
}

/* Phones: top to bottom, incidents one per line beside the rail. */
const PW = 290;
const TEXT_X = NODE + 14;
const ROW_TAG = 26;
const ROW_GAP = 22;
/** Name, chapter and the one-line parts list. */
const HEAD = 52;
const rowHeight = (s: Station) => HEAD + s.incidents.length * ROW_TAG - 4;

function Vertical() {
  let y = 0;
  const rows = STATIONS.map((s) => {
    const top = y;
    y += rowHeight(s) + ROW_GAP;
    return { s, top };
  });
  const PH = y - ROW_GAP;

  return (
    <svg
      viewBox={`-1 -1 ${PW + 2} ${PH + 2}`}
      className="block h-auto w-full sm:hidden"
    >
      <title>{TITLE}</title>
      {rows.slice(1).map(({ s, top }, i) => {
        const y1 = (rows[i]?.top ?? 0) + NODE + 8;
        const y2 = top - 8;
        return (
          <path
            key={s.id}
            d={`M${NODE / 2} ${y1}V${y2}M${NODE / 2 - 4} ${y2 - 5}l4 5 4-5`}
            fill="none"
            strokeWidth={1}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="stroke-site-text-tertiary"
          />
        );
      })}
      {rows.map(({ s, top }) => (
        <g key={s.id}>
          <Icon id={s.id} x={0} y={top} />
          <text
            x={TEXT_X}
            y={top + 15}
            className="fill-site-text font-display text-sm font-medium"
          >
            {s.name}
            <tspan dx={8} className="fill-site-accent-text font-mono text-2xs">
              ch. {s.chapter}
            </tspan>
          </text>
          <text
            x={TEXT_X}
            y={top + 34}
            className="fill-site-text-secondary font-mono text-2xs"
          >
            {s.parts.join(" ")}
          </text>
          {s.incidents.map((inc, i) => {
            const ty = top + HEAD + i * ROW_TAG - 8;
            return (
              <g key={inc.name.join(" ")}>
                <rect
                  x={TEXT_X}
                  y={ty}
                  width={PW - TEXT_X}
                  height={ROW_TAG - 4}
                  rx={5}
                  className="fill-site-bg-secondary stroke-site-border"
                  strokeWidth={1}
                />
                <text x={TEXT_X + 8} y={ty + 15} className="font-mono text-2xs">
                  <tspan className="fill-site-text">{inc.name.join(" ")}</tspan>
                  <tspan dx={8} className="fill-site-text-tertiary">
                    {inc.date}
                  </tspan>
                </text>
              </g>
            );
          })}
        </g>
      ))}
    </svg>
  );
}

/** Where a change travels from device to production, with real incidents at each stop. */
export function AttackPath() {
  return (
    <div>
      <Horizontal />
      <Vertical />
      <p className="mt-4 font-mono text-xs text-site-text-secondary sm:hidden">
        {EVERYWHERE}
      </p>
    </div>
  );
}

/**
 * The same stops as one row, for chapter openers. `lit` is the stop the
 * chapter covers, or every stop for the chapters that apply everywhere.
 */
export function PathStrip({ lit }: { lit: StationId | "all" }) {
  return (
    <ol className="flex items-start" aria-label="Stops on the path">
      {STATIONS.map((s, i) => {
        const on = lit === "all" || lit === s.id;
        return (
          <li
            key={s.id}
            aria-current={on && lit !== "all" ? "step" : undefined}
            className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center"
          >
            <span className="flex w-full items-center">
              <span
                aria-hidden="true"
                className={cn(
                  "h-px flex-1",
                  i > 0 ? "bg-site-border-hover" : "bg-transparent",
                )}
              />
              <svg
                viewBox="0 0 20 20"
                aria-hidden="true"
                className={cn(
                  "size-8 shrink-0 rounded-lg border p-1.5",
                  on
                    ? "border-site-accent bg-site-accent-subtle stroke-site-accent"
                    : "border-site-border stroke-site-text-tertiary",
                )}
                fill="none"
                strokeWidth={1.4}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={ICON[s.id]} />
              </svg>
              <span
                aria-hidden="true"
                className={cn(
                  "h-px flex-1",
                  i < STATIONS.length - 1
                    ? "bg-site-border-hover"
                    : "bg-transparent",
                )}
              />
            </span>
            <span
              className={cn(
                "px-1 font-mono text-xs leading-tight",
                on ? "text-site-accent-text" : "text-site-text-tertiary",
              )}
            >
              {s.name}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
