import { siteConfig } from "@/config/site";

/** Minimal JSON-LD shape: a schema.org `@type` plus arbitrary fields. */
export type JsonLdObject = {
  "@context": "https://schema.org";
  "@type": string;
  [key: string]: unknown;
};

const CONTEXT = "https://schema.org" as const;
const PERSON_ID = `${siteConfig.url}/#person`;
const WEBSITE_ID = `${siteConfig.url}/#website`;

/** Google doesn't follow `@id` across pages, so refs stay self-describing. */
const personRef = {
  "@type": "Person",
  "@id": PERSON_ID,
  name: siteConfig.author.name,
  url: siteConfig.url,
};

function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  const base = siteConfig.url.replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

/** The home page as a ProfilePage about the Person (Google's profile markup). */
export function buildProfilePageJsonLd(): JsonLdObject {
  const { "@context": _, ...person } = buildPersonJsonLd();
  return {
    "@context": CONTEXT,
    "@type": "ProfilePage",
    url: siteConfig.url,
    mainEntity: person,
  };
}

function buildPersonJsonLd(): JsonLdObject {
  return {
    "@context": CONTEXT,
    "@type": "Person",
    "@id": PERSON_ID,
    description: siteConfig.description,
    name: siteConfig.author.name,
    alternateName: siteConfig.author.username,
    url: siteConfig.url,
    image: absoluteUrl(siteConfig.author.photo),
    jobTitle: siteConfig.author.designation,
    address: {
      "@type": "PostalAddress",
      addressLocality: "Kathmandu",
      addressCountry: "NP",
    },
    worksFor: { "@type": "Organization", name: "Fetchly Labs" },
    alumniOf: {
      "@type": "CollegeOrUniversity",
      name: "Kathford International College of Engineering and Management",
    },
    knowsAbout: [
      "PyTorch Lightning",
      "LitServe",
      "LitData",
      "LitGPT",
      "Computer vision",
      "Deep learning",
      "Python",
    ],
    sameAs: Object.values(siteConfig.links),
  };
}

/** /about as an AboutPage; the full Person lives on the homepage's ProfilePage. */
export function buildAboutPageJsonLd(description: string): JsonLdObject {
  return {
    "@context": CONTEXT,
    "@type": "AboutPage",
    url: absoluteUrl("/about"),
    name: `About ${siteConfig.author.name}`,
    description,
    mainEntity: personRef,
    isPartOf: {
      "@type": "WebSite",
      "@id": WEBSITE_ID,
      name: siteConfig.author.name,
      url: siteConfig.url,
    },
  };
}

export function buildWebSiteJsonLd(): JsonLdObject {
  return {
    "@context": CONTEXT,
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: siteConfig.author.name,
    url: siteConfig.url,
    description: siteConfig.description,
    publisher: { "@id": PERSON_ID },
  };
}

type BlogPostingInput = {
  title: string;
  description: string;
  slug: string;
  publishedAt: string;
  updatedAt?: string;
  tags?: string[];
  image?: string;
};

export function buildBlogPostingJsonLd(post: BlogPostingInput): JsonLdObject {
  const url = absoluteUrl(`/blog/${post.slug}`);
  return {
    "@context": CONTEXT,
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    datePublished: post.publishedAt,
    dateModified: post.updatedAt || post.publishedAt,
    keywords: post.tags?.join(", "),
    image: post.image ? absoluteUrl(post.image) : undefined,
    author: personRef,
    publisher: personRef,
    isPartOf: { "@id": WEBSITE_ID },
  };
}

/** A flat trail of `{ name, path }` steps ending at the current page. */
export function buildBreadcrumbJsonLd(
  items: { name: string; path: string }[],
): JsonLdObject {
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

type ScholarlyArticleInput = {
  title: string;
  authors: readonly string[];
  journal: string;
  volume: string;
  pages: readonly [string, string];
  year: string;
  doi: string;
  url: string;
  abstract: string;
};

export function buildScholarlyArticleJsonLd(
  article: ScholarlyArticleInput,
): JsonLdObject {
  return {
    "@context": CONTEXT,
    "@type": "ScholarlyArticle",
    headline: article.title,
    name: article.title,
    abstract: article.abstract,
    datePublished: article.year,
    url: article.url,
    sameAs: `https://doi.org/${article.doi}`,
    pagination: `${article.pages[0]}-${article.pages[1]}`,
    isPartOf: {
      "@type": "PublicationVolume",
      volumeNumber: article.volume,
      isPartOf: { "@type": "Periodical", name: article.journal },
    },
    author: article.authors.map((name) =>
      name === siteConfig.author.name ? personRef : { "@type": "Person", name },
    ),
  };
}

type ResourceInput = {
  slug: string;
  hasPage: boolean;
  title: string;
  url: string;
  kind: string;
  source: string;
  people: string[];
  tldr: string;
};

/** Talks stay CreativeWork: a VideoObject without thumbnail and date fails validation. */
const RESOURCE_TYPES: Record<string, string> = {
  course: "Course",
  book: "Book",
  blog: "Blog",
  paper: "ScholarlyArticle",
  article: "Article",
};

/** /resources as a CollectionPage whose main entity lists every entry. */
export function buildResourceCollectionJsonLd(input: {
  path: string;
  name: string;
  description: string;
  resources: ResourceInput[];
}): JsonLdObject {
  return {
    "@context": CONTEXT,
    "@type": "CollectionPage",
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    isPartOf: { "@id": WEBSITE_ID },
    author: personRef,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: input.resources.length,
      itemListElement: input.resources.map((r, index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: resourceItem(r),
      })),
    },
  };
}

// List items should link to our own pages; the external site goes in sameAs.
function resourceItem(r: ResourceInput) {
  return {
    "@type": RESOURCE_TYPES[r.kind] ?? "CreativeWork",
    name: r.title,
    ...(r.hasPage
      ? { url: absoluteUrl(`/resources/${r.slug}`), sameAs: r.url }
      : { url: r.url }),
    description: r.tldr,
    ...(r.kind === "course"
      ? { provider: { "@type": "Organization", name: r.source } }
      : { publisher: { "@type": "Organization", name: r.source } }),
    ...(r.people.length > 0 && {
      [r.kind === "course" ? "instructor" : "author"]: r.people.map((name) => ({
        "@type": "Person",
        name,
      })),
    }),
  };
}

/** A learning path: an ordered ItemList of its steps, in the order to take them. */
export function buildLearningPathJsonLd(path: {
  slug: string;
  title: string;
  promise: string;
  steps: ResourceInput[];
}): JsonLdObject {
  return {
    "@context": CONTEXT,
    "@type": "ItemList",
    name: path.title,
    description: path.promise,
    url: absoluteUrl(`/resources/paths/${path.slug}`),
    author: personRef,
    itemListOrder: "https://schema.org/ItemListOrderAscending",
    numberOfItems: path.steps.length,
    itemListElement: path.steps.map((r, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: resourceItem(r),
    })),
  };
}

const PROVIDERS: [prefix: string, name: string][] = [
  ["Stanford", "Stanford University"],
  ["MIT", "Massachusetts Institute of Technology"],
  ["Harvard", "Harvard University"],
  ["Google", "Google"],
];

// `source` may be a format, not an institution: no provider then.
function providerName(source: string): string | undefined {
  return PROVIDERS.find(([prefix]) => source.startsWith(prefix))?.[1];
}

const persons = (people: string[]) =>
  people.map((name) => ({ "@type": "Person", name }));

/**
 * A course page: the course itself, with one online instance per edition
 * (term), newest first.
 */
export function buildCourseJsonLd(course: {
  title: string;
  tldr: string;
  slug: string;
  url: string;
  source: string;
  people: string[];
  editions: {
    term?: string;
    url: string;
    people: string[];
    totalSec: number;
  }[];
}): JsonLdObject {
  const instructor = persons(course.people);
  const provider = providerName(course.source);
  return {
    "@context": CONTEXT,
    "@type": "Course",
    name: course.title,
    description: course.tldr,
    url: absoluteUrl(`/resources/${course.slug}`),
    sameAs: course.url,
    ...(provider && { provider: { "@type": "Organization", name: provider } }),
    ...(instructor.length > 0 && { instructor }),
    hasCourseInstance: course.editions.map((edition) => {
      const taught = persons(edition.people);
      return {
        "@type": "CourseInstance",
        courseMode: "online",
        ...(edition.term && { name: edition.term }),
        url: edition.url,
        ...(edition.totalSec > 0 && {
          courseWorkload: `PT${Math.round(edition.totalSec / 3600)}H`,
        }),
        ...(taught.length > 0 && { instructor: taught }),
      };
    }),
  };
}

type SoftwareSourceCodeInput = {
  title: string;
  description: string;
  slug: string;
  githubLink?: string;
  tags?: string[];
  publishedAt: string;
  updatedAt?: string;
};

export function buildSoftwareSourceCodeJsonLd(
  project: SoftwareSourceCodeInput,
): JsonLdObject {
  return {
    "@context": CONTEXT,
    "@type": "SoftwareSourceCode",
    name: project.title,
    description: project.description,
    url: absoluteUrl(`/projects/${project.slug}`),
    codeRepository: project.githubLink,
    keywords: project.tags?.join(", "),
    datePublished: project.publishedAt,
    dateModified: project.updatedAt || project.publishedAt,
    author: personRef,
  };
}

/**
 * One of the site's own courses. Google retired its Course rich result in
 * 2025, so this is for other schema.org readers: plain facts, no dates or
 * workload while the course is still being written.
 */
export function buildLearnCourseJsonLd(course: {
  title: string;
  description: string;
  path: string;
  /** Ideas from the stages that are written, not planned ones. */
  teaches: string[];
  educationalLevel: string;
  prerequisites?: string[];
}): JsonLdObject {
  const url = absoluteUrl(course.path);
  return {
    "@context": CONTEXT,
    "@type": "Course",
    "@id": `${url}#course`,
    name: course.title,
    description: course.description,
    url,
    inLanguage: "en",
    isAccessibleForFree: true,
    educationalLevel: course.educationalLevel,
    ...(course.teaches.length > 0 && { teaches: course.teaches }),
    ...(course.prerequisites && {
      coursePrerequisites: course.prerequisites,
    }),
    author: personRef,
    provider: personRef,
    offers: { "@type": "Offer", category: "Free", price: 0 },
    hasCourseInstance: {
      "@type": "CourseInstance",
      // Self-paced: no start date, no schedule.
      courseMode: ["online", "asynchronous"],
      instructor: personRef,
    },
    isPartOf: { "@id": WEBSITE_ID },
  };
}

/**
 * A lesson as an Article (a type Google reads) that is part of its Course,
 * with the CreativeWork learning properties. No dates: lessons don't record them.
 */
export function buildLessonJsonLd(lesson: {
  title: string;
  description: string;
  path: string;
  minutes: number;
  goals: string[];
  educationalLevel: string;
  course: { title: string; path: string };
}): JsonLdObject {
  const url = absoluteUrl(lesson.path);
  const courseUrl = absoluteUrl(lesson.course.path);
  // Lesson text may mark code with backticks; structured data is plain text.
  const plain = (text: string) => text.replaceAll("`", "");
  return {
    "@context": CONTEXT,
    "@type": "Article",
    headline: plain(lesson.title),
    description: plain(lesson.description),
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    inLanguage: "en",
    isAccessibleForFree: true,
    learningResourceType: "Lesson",
    educationalLevel: lesson.educationalLevel,
    teaches: lesson.goals.map(plain),
    timeRequired: `PT${lesson.minutes}M`,
    author: personRef,
    publisher: personRef,
    isPartOf: {
      "@type": "Course",
      "@id": `${courseUrl}#course`,
      name: lesson.course.title,
      url: courseUrl,
    },
  };
}
