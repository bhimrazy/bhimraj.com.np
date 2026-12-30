import { OSS_START_LABEL } from "./start-date";

type TimelineQuote = {
  text: string;
  author: string;
  role: string;
};

type TimelineLink = {
  label: string;
  href: string;
};

export type TimelineItem = {
  /** "Mon YYYY" */
  date: string;
  title: string;
  body: string;
  link?: TimelineLink;
  quotes?: TimelineQuote[];
  /** A turning point: drawn larger on the rail. Everything else is a regular beat. */
  milestone?: boolean;
};

/**
 * Oldest first. Dates for the "Nth merged PR" entries come from the GitHub
 * search API; the "Nth commit" entries use GitHub's contributor count, the
 * same metric as the totals above the timeline.
 */
export const TIMELINE: TimelineItem[] = [
  {
    // Same source as the "Active since" stat.
    date: OSS_START_LABEL,
    title: "Joined the Lightning AI Studios Publisher Program",
    body: "Invited to build Studios with the team. This is where my time with Lightning AI starts.",
    quotes: [
      {
        text: "We're excited for you to collaborate with us and build some great Studios.",
        author: "Corey Strausman",
        role: "then at Lightning AI",
      },
    ],
  },
  {
    date: "Mar 2024",
    title: "Published my first Lightning Studio",
    body: "The first thing I published on Lightning AI. It led me to contribute to the open-source code behind it.",
    link: {
      label: "View the announcement",
      href: "https://x.com/bhimrazy/status/1773618727910588875",
    },
  },
  {
    date: "May 2024",
    title: "First PR to a Lightning AI repo: LitServe",
    body: "It merged a couple of days later, with a few words from the founders that I still keep around.",
    milestone: true,
    link: {
      label: "LitServe #113",
      href: "https://github.com/Lightning-AI/LitServe/pull/113",
    },
    quotes: [
      {
        text: "Let's goo! Merged 🚀",
        author: "Luca Antiga",
        role: "then CTO, Lightning AI",
      },
      {
        text: "congrats @bhimrazy! solid contribution",
        author: "William Falcon",
        role: "then CEO, Lightning AI",
      },
    ],
  },
  {
    date: "Jun 2024",
    title: "First PR to LitData",
    body: "A one-line change. LitData later became the repo I contribute to most.",
    link: {
      label: "LitData #169",
      href: "https://github.com/Lightning-AI/litData/pull/169",
    },
  },
  {
    date: "Aug 2024",
    title: "Joined the LitData core team",
    body: "Invited after a few months of contributions. It is the small group of maintainers who shape where the library goes next.",
    milestone: true,
    quotes: [
      {
        text: "I want to welcome Bhimraj Yadav to the LitData core-team. He made some splendid contributions to LitData in the past months and we are quite eager to see what comes next 😉",
        author: "Thomas Chaton",
        role: "LitData core team, Lightning AI",
      },
    ],
  },
  {
    date: "Aug 2024",
    title: "Shipped my first LitData release",
    body: "LitData v0.2.24, the first release I handled from start to finish.",
    link: {
      label: "LitData v0.2.24 release notes",
      href: "https://github.com/Lightning-AI/litdata/releases/tag/v0.2.24",
    },
  },
  {
    date: "Feb 2025",
    title: "Became a Tier 2 OSS Contributor at Lightning AI",
    body: "Recognized by Lightning AI after a year of work on LitData, LitServe and other repos.",
    milestone: true,
  },
  {
    date: "Apr 2025",
    title: "First PR to LitGPT",
    body: "OpenAI-spec support for `litgpt serve`, my first change to an LLM library.",
    link: {
      label: "LitGPT #1943",
      href: "https://github.com/Lightning-AI/litgpt/pull/1943",
    },
  },
  {
    date: "May 2025",
    title: "50th merged PR to LitData",
    body: "I shipped v0.2.46 the same day.",
    link: {
      label: "LitData #579",
      href: "https://github.com/Lightning-AI/litData/pull/579",
    },
  },
  {
    date: "Jun 2025",
    title: "First PR to PyTorch Lightning itself",
    body: "A small docs fix to the compatibility matrix.",
    link: {
      label: "PyTorch Lightning #20948",
      href: "https://github.com/Lightning-AI/pytorch-lightning/pull/20948",
    },
  },
  {
    date: "Oct 2025",
    title: "100th commit to LitData",
    body: "By now it was the repo I worked on most, from streaming datasets to releases.",
    milestone: true,
  },
  {
    date: "Nov 2025",
    title: "Started contributing to datasketch",
    body: "CI fixes for ekzhu/datasketch, a widely used library of probabilistic data structures.",
    link: {
      label: "datasketch #253",
      href: "https://github.com/ekzhu/datasketch/pull/253",
    },
  },
  {
    date: "Dec 2025",
    title: "50th commit to PyTorch Lightning",
    body: "Six months after that first docs fix.",
  },
  {
    date: "Dec 2025",
    title: "Cut my first LitServe release",
    body: "LitServe v0.2.17, the second Lightning library I've released.",
    link: {
      label: "LitServe v0.2.17 release notes",
      href: "https://github.com/Lightning-AI/LitServe/releases/tag/v0.2.17",
    },
  },
  {
    date: "Jan 2026",
    title: "Cut my first PyTorch Lightning release",
    body: "Lightning v2.6.1, a release of the main framework, from start to finish.",
    milestone: true,
    link: {
      label: "PyTorch Lightning v2.6.1 release notes",
      href: "https://github.com/Lightning-AI/pytorch-lightning/releases/tag/2.6.1",
    },
  },
  {
    date: "Aug 2026",
    title: "250th merged PR across Lightning AI",
    body: "Two years and three months after the first one.",
    milestone: true,
    link: {
      label: "LitServe #727",
      href: "https://github.com/Lightning-AI/LitServe/pull/727",
    },
  },
  {
    date: "Aug 2026",
    title: "receipt-ocr passed 500 stars",
    body: "The side project I started in December 2023 crossed 500 GitHub stars.",
    link: {
      label: "bhimrazy/receipt-ocr",
      href: "https://github.com/bhimrazy/receipt-ocr",
    },
  },
  {
    date: "Aug 2026",
    title: "100th commit to PyTorch Lightning",
    body: "By GitHub's contributor count, just over a year after that first docs fix.",
    milestone: true,
  },
  {
    date: "Oct 2026",
    title: "100th merged PR to LitData",
    body: "Nearly two and a half years after a one-line first PR.",
    link: {
      label: "LitData #941",
      href: "https://github.com/Lightning-AI/litData/pull/941",
    },
  },
  {
    date: "Oct 2026",
    title: "500th contribution across the ecosystem",
    body: "Five hundred commits across the repos I contribute to, by GitHub's count. Most are in Lightning AI repos.",
    milestone: true,
  },
];

/** Pulls the year out of a "Mon YYYY" date label, e.g. "Mar 2024" -> "2024". */
function yearOf(date: string): string {
  return date.split(" ").at(-1) ?? date;
}

/** Groups already-ordered timeline items into [year, items][] runs, preserving order. */
export function groupByYear(items: TimelineItem[]): [string, TimelineItem[]][] {
  const groups: [string, TimelineItem[]][] = [];
  for (const item of items) {
    const year = yearOf(item.date);
    const last = groups.at(-1);
    if (last && last[0] === year) {
      last[1].push(item);
    } else {
      groups.push([year, [item]]);
    }
  }
  return groups;
}

/**
 * Newest-first split for the collapsible journey: the `recent` entries are
 * always visible, the `earlier` ones sit behind "Show full journey".
 */
export function splitJourney(items: TimelineItem[], visible: number) {
  const newestFirst = [...items].reverse();
  return {
    recent: newestFirst.slice(0, visible),
    earlier: newestFirst.slice(visible),
  };
}

/** Every quote in the journey, newest first, with the moment it was said. */
export function journeyQuotes() {
  return [...TIMELINE].reverse().flatMap((item) =>
    (item.quotes ?? []).map((quote) => ({
      ...quote,
      context: `${item.title} · ${item.date}`,
      href: item.link?.href,
    })),
  );
}
