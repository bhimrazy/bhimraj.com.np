/**
 * Closed lists for resource entries. The content schema validates against
 * these, so a typo in a file fails the build instead of making a new group.
 */

/** Order here is the order of the groups on /resources. */
export const RESOURCE_KINDS = [
  "course",
  "book",
  "talk",
  "paper",
  "article",
] as const;
export type ResourceKind = (typeof RESOURCE_KINDS)[number];

export const KIND_LABELS: Record<ResourceKind, { one: string; many: string }> =
  {
    course: { one: "Course", many: "Courses" },
    book: { one: "Book", many: "Books" },
    talk: { one: "Talk", many: "Talks" },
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
  "reliability",
] as const;
export type TopicGroup = (typeof TOPIC_GROUPS)[number];

/** Colours from the site tokens (`--site-topic-*` in globals.css). */
export type TopicHue = "amber" | "blue" | "green" | "violet" | "stone";

export const GROUP_INFO: Record<
  TopicGroup,
  { label: string; heading: string; hue: TopicHue }
> = {
  llms: { label: "LLMs", heading: "LLMs", hue: "amber" },
  agents: { label: "Agents", heading: "Agents and AI tools", hue: "blue" },
  "deep-learning": {
    label: "Deep learning",
    heading: "Deep learning and vision",
    hue: "green",
  },
  "ml-systems": {
    label: "ML systems",
    heading: "Efficient AI and ML systems",
    hue: "violet",
  },
  reliability: {
    label: "Reliability",
    heading: "Reliability and security",
    hue: "stone",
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
  sre: "reliability",
  security: "reliability",
};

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
