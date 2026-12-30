/**
 * Homepage copy. Keep it general: the hero names no orgs or projects, and the
 * specifics live in the cards further down. Live numbers come from
 * `@bhimrazy/github` inside each section, not from here.
 */

export const PERSON = {
  name: "Bhimraj Yadav",
  handle: "@bhimrazy",
  role: "Software engineer",
  city: "Kathmandu, Nepal",
  avatar: "/bhimraj-yadav-avatar.webp",
  portrait: "/bhimraj-yadav-portrait.webp",
  studios: "https://lightning.ai/bhimrajyadav",
} as const;

/**
 * The lines of work, with equal weight: none of them is "the" identity.
 * The first three are the Experience cards; research feeds the Writing column.
 */
export const THREADS = [
  {
    key: "product",
    verb: "Lead and build products",
    org: "Fetchly Labs",
    orgHref: "https://www.fetch.ly/",
    role: "Software Engineer · full-time",
    since: "2022",
    line: "Leading the team that takes products and features from idea to launch, and building right alongside them.",
    highlight: "Trusted to step in when a project needs direction.",
    logo: "fetchly",
  },
  {
    key: "oss",
    verb: "Maintain open source",
    org: "Lightning AI",
    orgHref: "https://lightning.ai",
    role: "Tier 2 open-source contributor",
    since: "2024",
    line: "Helping maintain open-source tools teams use to train and serve models, and cutting their releases.",
    highlight: "From first PR to helping maintain the ecosystem.",
    logo: "lightning",
  },
  {
    key: "infra",
    verb: "Advise on software & infra",
    org: "StableCluster",
    orgHref: "https://stablecluster.com",
    role: "Consultant",
    since: "2024",
    line: "Guiding AI and software teams on cloud infrastructure, deployment workflows and production-ready systems, and getting hands-on when the work needs it.",
    logo: "stablecluster",
  },
  {
    key: "research",
    verb: "Do research",
    org: "Computer vision & healthcare AI",
    role: "IEEE Access 2024 · MS in Applied AI (in progress)",
    since: null,
    line: "Co-authored a peer-reviewed study of segmentation models. Now interested in small, efficient vision-language models that can run where doctors are scarce.",
    logo: undefined,
  },
] as const;

/** Selected work: his own projects, model work, and research, not one org. */
export const SELECTED_WORK = [
  {
    title: "Receipt OCR",
    kind: "Product · Open source",
    line: "Receipts to structured data: an open-source Python package, and a web app to scan, check and export them.",
    href: "/projects/receipt-ocr",
    meta: "stars", // filled from getFeaturedRepoStats()
    app: "https://receipt-ocr.bhimraj.com.np",
  },
  {
    title: "vps-ready",
    kind: "My project",
    line: "A Rust CLI that makes a fresh VPS ready and secure: audit, plan, apply and roll back, without locking yourself out.",
    href: "https://vps-ready.bhimraj.com.np",
    meta: "Oct 2026",
    stack: "Rust",
    // From the demo session in the vps-ready README.
    terminal: [
      { cmd: "sudo vps-ready audit", out: "21 passed · 5 failed · 1 unknown" },
      {
        cmd: "sudo vps-ready apply --profile minimal",
        out: "Confirm in a new login, or it rolls back",
      },
    ],
  },
  {
    title: "Model APIs, demos and experiments",
    kind: "Projects",
    line: "Object detection and text-to-speech APIs, chat apps for vision-language models like Qwen2-VL and Llama 3.2 Vision, and diabetic retinopathy detection.",
    href: "/projects",
    meta: "2024 – 2026",
  },
  {
    title:
      "A Comparative Study of State-of-the-Art Deep Learning Models for Semantic Segmentation of Pores in Scanning Electron Microscope Images of Activated Carbon",
    kind: "Research · IEEE Access",
    line: "Peer-reviewed journal paper, co-authored with B. Pokharel et al. Vol. 12, pp. 50217–50243.",
    href: "https://ieeexplore.ieee.org/document/10478488",
    meta: "2024",
  },
] as const;

/** One entry in a "Currently" row: a short name, an optional note, a link. */
export type NowItem = { text: string; note?: string; href?: string };

/**
 * Chips under the hero buttons. The first always shows; the rest take turns,
 * one per visit, starting with the first of them. Keep notes to ~5 words.
 * Site paths open in the same tab.
 */
export const HERO_CHIPS = {
  fixed: {
    text: "Receipt OCR",
    note: "Receipts to structured data",
    href: "https://receipt-ocr.bhimraj.com.np",
  },
  inTurn: [
    {
      text: "Rust course",
      note: "For Python developers",
      href: "/learn/rust",
    },
    {
      text: "Robotics lab",
      note: "Build a line follower",
      href: "/learn/robotics",
    },
    {
      text: "vps-ready",
      note: "Harden a fresh VPS, safely",
      href: "https://vps-ready.bhimraj.com.np",
    },
  ],
} as const satisfies {
  fixed: Required<NowItem>;
  inTurn: readonly Required<NowItem>[];
};

export const PERSONAL = {
  interests: ["Travelling", "Exploring new things", "Working out", "Music"],
  /** Things he's into at work, shown with the interests in Off the clock. */
  curiosities: ["LLMs", "Agents", "Open source", "Rust"],
  currently: {
    building: [
      {
        text: "vps-ready",
        note: "make a fresh VPS ready and secure",
        href: "https://vps-ready.bhimraj.com.np",
      },
      {
        text: "Receipt OCR",
        note: "structured data from receipts with OCR and LLMs",
        href: "https://receipt-ocr.bhimraj.com.np",
      },
    ],
    learning: [
      {
        text: "CME 295: Transformers & LLMs",
        note: "Stanford",
        href: "https://cme295.stanford.edu/",
      },
      {
        text: "6.5940: TinyML and Efficient AI Computing",
        note: "MIT",
        href: "https://hanlab.mit.edu/courses/2026-fall-65940",
      },
    ],
    reading: [
      {
        text: "Building Secure & Reliable Systems",
        note: "Google",
        href: "https://google.github.io/building-secure-and-reliable-systems/raw/toc.html",
      },
      {
        text: "Site Reliability Engineering",
        note: "Google",
        href: "https://sre.google/sre-book/table-of-contents/",
      },
    ],
  },
  voiceLine:
    "Away from the keyboard, you'll find me travelling, exploring new things, working out, or lost in a good playlist.",
} as const;
