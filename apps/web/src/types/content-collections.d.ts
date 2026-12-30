declare module "content-collections" {
  export interface ContentMeta {
    path: string;
  }

  export interface BlogPost {
    _meta: ContentMeta;
    title: string;
    seoTitle?: string;
    seoDescription?: string;
    description: string;
    publishedAt: string;
    updatedAt?: string;
    tags: string[];
    image: string;
    imageDark?: string;
    featured: boolean;
    /** Compiled MDX body (rendered with `<MDXContent>`). */
    mdx: string;
    /** From `postMeta()` in `components/blog/post-meta.ts`. */
    dek: string | null;
    toc: { id: string; text: string; level: number }[];
    readingTime: string;
    coverInBody: boolean;
    /** From the cover file in `public/`; null when it can't be read. */
    coverSize: { width: number; height: number } | null;
    /** Body as static HTML for the RSS feed; figures link to the post. */
    feedHtml: string;
  }

  export interface Project {
    _meta: ContentMeta;
    title: string;
    seoTitle?: string;
    seoDescription?: string;
    description: string;
    tagline?: string;
    facts: { label: string; value: string }[];
    publishedAt: string;
    updatedAt?: string;
    tags: string[];
    /** `/projects/<slug>/cover.webp`; see content-collections.ts. */
    image?: string;
    /** Wide README banner; see content-collections.ts. */
    banner?: {
      src: string;
      lightSrc?: string;
      width: number;
      height: number;
      alt: string;
    };
    githubLink?: string;
    liveLink?: string;
    liveLabel?: string;
    featured: boolean;
    order?: number;
    category:
      "Developer Tools" | "Model Serving" | "Computer Vision & Medical AI";
    mdx: string;
    toc: import("@/lib/toc").TocItem[];
  }

  export interface Resource {
    _meta: ContentMeta;
    content: string;
    title: string;
    url: string;
    kind: import("@/components/resources/taxonomy").ResourceKind;
    source: string;
    people: string[];
    /** The default edition's term. */
    term?: string;
    tldr: string;
    topics: import("@/components/resources/taxonomy").ResourceTopic[];
    added: string;
    status?: import("@/components/resources/taxonomy").ResourceStatus;
    note?: string;
    video: boolean;
    featured: boolean;
    /** Blogs: the posts to start with, newest first. */
    posts: { title: string; url: string; date: string; tldr: string }[];
    /** Cover word when the title has no course code. */
    cover?: string;
    watched?: number;
    forWho?: string;
    skipIf?: string;
    prereqs: string[];
    /** Newest first; the first is the default. See `normaliseEditions`. */
    editions: [
      import("@/components/resources/editions").Edition,
      ...import("@/components/resources/editions").Edition[],
    ];
    /** The body as HTML: my notes on the course, or null when empty. */
    notes: string | null;
    hasPage: boolean;
  }

  export interface LearningPath {
    _meta: ContentMeta;
    content: string;
    title: string;
    promise: string;
    forWho: string;
    startIf: string;
    order: number;
    /** Every step in order; a staged path's stages flattened. */
    steps: { resource: string; why: string }[];
    /** Empty for a path without stages. */
    stages: import("@/components/resources/stages").PathStage[];
    /** The body as HTML, or null when empty. */
    intro: string | null;
  }

  export interface Lesson {
    _meta: ContentMeta;
    title: string;
    stage: number;
    order: number;
    summary: string;
    minutes: number;
    status: "draft" | "published";
    ai: import("@/components/learn/catalog").AiMode;
    goals: string[];
    /** Off the main line: listed, never counted toward the stage. */
    optional: boolean;
    /** The course slug: the file's directory. */
    course: string;
    /** The file name without `.mdx`. */
    slug: string;
    /** Compiled MDX body (rendered with `<MDXContent>`). */
    mdx: string;
    /** Exercises and questions that store progress, in lesson order. */
    items: {
      id: string;
      kind: import("@/components/learn/lesson-code").ItemKind;
    }[];
    /** Each `<Files>` block's files and each download, in page order; see `lessonFiles`. */
    files: import("@/components/learn/project").ProjectFile[][];
    /** Has a `<Terminal>` or `<Files>`: worked on the learner's machine. */
    local: boolean;
    /** Plain Markdown of the lesson, without tests, solutions or answers. */
    markdown: string;
  }

  export const allBlogPosts: BlogPost[];
  export const allProjects: Project[];
  export const allResources: Resource[];
  export const allLearningPaths: LearningPath[];
  export const allLessons: Lesson[];
}
