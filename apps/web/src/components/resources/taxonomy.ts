/**
 * Closed lists for resource entries. The content schema validates against
 * these, so a typo in a file fails the build instead of making a new group.
 */

/** Order here is the order of the groups on /resources. */
export const RESOURCE_KINDS = [
  "course",
  "book",
  "talk",
  "blog",
  "paper",
  "article",
] as const;
export type ResourceKind = (typeof RESOURCE_KINDS)[number];

export const KIND_LABELS: Record<ResourceKind, { one: string; many: string }> =
  {
    course: { one: "Course", many: "Courses" },
    book: { one: "Book", many: "Books" },
    talk: { one: "Talk", many: "Talks" },
    blog: { one: "Blog", many: "Blogs" },
    paper: { one: "Paper", many: "Papers" },
    article: { one: "Article", many: "Articles" },
  };

export const RESOURCE_TOPICS = [
  "llms",
  "agents",
  "efficient-ai",
  "ml-systems",
  "computer-vision",
  "generative-models",
  "research-skills",
  "dev-workflow",
  "system-design",
  "sre",
  "security",
] as const;
export type ResourceTopic = (typeof RESOURCE_TOPICS)[number];

export const TOPIC_LABELS: Record<ResourceTopic, string> = {
  llms: "LLMs",
  agents: "Agents",
  "efficient-ai": "Efficient AI",
  "ml-systems": "ML systems",
  "computer-vision": "Computer vision",
  "generative-models": "Generative models",
  "research-skills": "Research skills",
  "dev-workflow": "Dev workflow",
  "system-design": "System design",
  sre: "SRE",
  security: "Security",
};

/**
 * Topics are grouped for the /resources page: one chip, one heading and one
 * colour per group. Order here is the order of the chips and the groups.
 * A new group needs a hue; see `HUE_CLASSES` in catalogue.ts.
 */
export const TOPIC_GROUPS = [
  "llms",
  "agents",
  "deep-learning",
  "ml-systems",
  "system-design",
  "reliability",
  "security",
] as const;
export type TopicGroup = (typeof TOPIC_GROUPS)[number];

/** Colours from the site tokens (`--site-topic-*` in globals.css). */
export type TopicHue =
  "amber" | "blue" | "green" | "violet" | "teal" | "stone" | "rose";

/** `about` opens the group's page at /resources/topics/<group>. */
export const GROUP_INFO: Record<
  TopicGroup,
  { label: string; heading: string; hue: TopicHue; about: string }
> = {
  llms: {
    label: "LLMs",
    heading: "LLMs",
    hue: "amber",
    about:
      "How large language models work and how they're built, from the Transformer to training one yourself.",
  },
  agents: {
    label: "Agents",
    heading: "Agents and AI tools",
    hue: "blue",
    about:
      "How agents plan, use tools and run, and how to work with AI tools day to day.",
  },
  "deep-learning": {
    label: "Deep learning",
    heading: "Deep learning and vision",
    hue: "green",
    about:
      "Computer vision, diffusion and other generative models, and how deep learning research gets done.",
  },
  "ml-systems": {
    label: "ML systems",
    heading: "Efficient AI and ML systems",
    hue: "violet",
    about:
      "Making models smaller and faster, and the systems, hardware and energy they run on.",
  },
  "system-design": {
    label: "System design",
    heading: "System design in practice",
    hue: "teal",
    about:
      "How real teams designed, scaled and changed their systems, and the trade-offs they accepted.",
  },
  reliability: {
    label: "Reliability",
    heading: "Reliability",
    hue: "stone",
    about:
      "Running systems people depend on: SLOs, on-call, incidents and postmortems.",
  },
  security: {
    label: "Security",
    heading: "Security",
    hue: "rose",
    about:
      "How attacks work and how to build and run software that holds up against them, including AI systems.",
  },
};

/** The group each topic belongs to; an entry sits in its first topic's. */
export const TOPIC_GROUP: Record<ResourceTopic, TopicGroup> = {
  llms: "llms",
  agents: "agents",
  "dev-workflow": "agents",
  "efficient-ai": "ml-systems",
  "ml-systems": "ml-systems",
  "computer-vision": "deep-learning",
  "generative-models": "deep-learning",
  "research-skills": "deep-learning",
  "system-design": "system-design",
  sre: "reliability",
  security: "security",
};

/** Kinds to finish in one sitting; the "short" filter finds them all. */
export const SHORT_KINDS: readonly ResourceKind[] = [
  "talk",
  "article",
  "paper",
];

export const SHORT_LABEL = { one: "Short piece", many: "Short pieces" };

export const RESOURCE_STATUSES = [
  "recommended",
  "revisiting",
  "queued",
] as const;
export type ResourceStatus = (typeof RESOURCE_STATUSES)[number];

export const STATUS_LABELS: Record<ResourceStatus, string> = {
  recommended: "Recommended",
  revisiting: "Revisiting",
  queued: "On my list",
};

/** What a course-material link points to; the page shows its label. */
export const MATERIAL_KINDS = [
  "slides",
  "reading",
  "code",
  "lab",
  "page",
  "exam",
  "doc",
] as const;
export type MaterialKind = (typeof MATERIAL_KINDS)[number];

export const MATERIAL_LABELS: Record<MaterialKind, string> = {
  slides: "Slides",
  reading: "Reading",
  code: "Code",
  lab: "Lab",
  page: "Lecture page",
  exam: "Exam",
  doc: "Document",
};
