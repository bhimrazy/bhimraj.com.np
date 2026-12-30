import { readFile } from "node:fs/promises";
import { defineCollection, defineConfig } from "@content-collections/core";
import { compileMarkdown } from "@content-collections/markdown";
import { compileMDX } from "@content-collections/mdx";
import rehypeShiki from "@shikijs/rehype";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import type { Pluggable } from "unified";
import { z } from "zod";
import { feedHtml } from "./src/components/blog/feed-html";
import { publicImageSize } from "./src/components/blog/image-size";
import {
  contentToc,
  postMeta,
  remarkDropDek,
} from "./src/components/blog/post-meta";
import rehypeArticle from "./src/components/blog/rehype-article";
import { AI_MODES } from "./src/components/learn/catalog";
import {
  itemManifest,
  lessonFiles,
  parseLessonCode,
} from "./src/components/learn/lesson-code";
import { lessonMarkdown } from "./src/components/learn/lesson-markdown";
import { rehypeTableLabels } from "./src/components/learn/rehype-table-labels";
import { remarkLessonCode } from "./src/components/learn/remark-lesson-code";
import { codeTransformers } from "./src/components/mdx/shiki-transformers";
import { normaliseEditions } from "./src/components/resources/editions";
import { flattenStages } from "./src/components/resources/stages";
import {
  MATERIAL_KINDS,
  RESOURCE_KINDS,
  RESOURCE_STATUSES,
  RESOURCE_TOPICS,
} from "./src/components/resources/taxonomy";
import { allFilesLoaded } from "./src/lib/content-files";

const rehypePlugins: Pluggable[] = [
  rehypeSlug,
  [
    rehypeShiki,
    {
      themes: {
        dark: "github-dark",
        light: "github-light",
      },
      defaultColor: false,
      transformers: codeTransformers,
    },
  ],
];

// Blog posts get extra editorial markup (figures, heading anchors); the dek
// shows under the title, so the body drops it. GFM brings `[^id]` footnotes,
// which rehypeArticle turns into the References list.
const blogMdxOptions = (cover: string) => ({
  remarkPlugins: [remarkGfm, remarkDropDek],
  rehypePlugins: [...rehypePlugins, [rehypeArticle, { cover }] as Pluggable],
});

const BlogPost = defineCollection({
  name: "BlogPost",
  directory: "src/content/blog",
  include: "*.mdx",
  onSuccess: (docs) => allFilesLoaded("src/content/blog", ".mdx", docs.length),
  schema: z.object({
    content: z.string(),
    title: z.string(),
    /** Search title and description when the on-page ones run long. */
    seoTitle: z.string().optional(),
    seoDescription: z.string().optional(),
    description: z.string(),
    publishedAt: z.string(),
    updatedAt: z.string(),
    tags: z.array(z.string()),
    image: z.string(),
    /** Cover for the dark theme; `image` stays the default and the social image. */
    imageDark: z.string().optional(),
    featured: z.boolean().default(false),
  }),
  transform: async (document, context) => {
    const mdx = await compileMDX(
      context,
      document,
      blogMdxOptions(document.image),
    );
    return {
      ...document,
      ...postMeta(document.content, document.image),
      // Light and dark covers share one size.
      coverSize: publicImageSize(document.image),
      mdx,
      feedHtml: feedHtml(mdx, `/blog/${document._meta.path}`),
    };
  },
});

// Lessons keep the editorial markup but have no dek; GFM gives them pipe
// tables. `remarkLessonCode` hands the code inside lesson components
// (starters, tests) to them as props.
const lessonMdxOptions: {
  remarkPlugins: Pluggable[];
  rehypePlugins: Pluggable[];
} = {
  remarkPlugins: [remarkGfm, remarkLessonCode],
  rehypePlugins: [...rehypePlugins, rehypeArticle, rehypeTableLabels],
};

/**
 * A lesson of one of the site's own courses (`components/learn/courses.ts`).
 * The directory is the course slug and the file name the lesson slug.
 * `getLessons()` checks each lesson's stage against the course.
 */
const Lesson = defineCollection({
  name: "Lesson",
  directory: "src/content/courses",
  include: "*/*.mdx",
  schema: z.object({
    content: z.string(),
    title: z.string(),
    /** The stage's `n` in the course definition. */
    stage: z.number().int().positive(),
    /** Position within the stage, lowest first. */
    order: z.number().int().positive(),
    /** One sentence: what the learner has by the end. */
    summary: z.string(),
    /** Honest time including the exercises. */
    minutes: z.number().int().positive(),
    status: z.enum(["draft", "published"]),
    /** How to use an AI assistant in this lesson; see `ai-label.tsx`. */
    ai: z.enum(AI_MODES),
    goals: z.array(z.string()).min(1).max(4),
    /**
     * Off the main line: listed with an "Optional" marker, never counted
     * toward the stage, its milestone or Continue.
     */
    optional: z.boolean().default(false),
  }),
  transform: async (document, context) => {
    // Parsed from the file itself so problems report its line numbers.
    // They throw, and a thrown transform fails a production build.
    const file = `src/content/courses/${document._meta.filePath}`;
    const { items } = parseLessonCode(await readFile(file, "utf8"), file);
    const mdx = await compileMDX(context, document, lessonMdxOptions);
    const { content, ...meta } = document;
    return {
      ...meta,
      course: document._meta.directory,
      slug: document._meta.fileName.replace(/\.mdx$/, ""),
      mdx,
      items: itemManifest(items),
      files: lessonFiles(items),
      local: items.some((i) => i.kind === "terminal" || i.kind === "files"),
      markdown: lessonMarkdown(content, meta),
    };
  },
});

const Project = defineCollection({
  name: "Project",
  directory: "src/content/projects",
  include: "*.md",
  onSuccess: (docs) =>
    allFilesLoaded("src/content/projects", ".md", docs.length),
  schema: z.object({
    content: z.string(),
    title: z.string(),
    /** Search title and description when the on-page ones run long. */
    seoTitle: z.string().optional(),
    seoDescription: z.string().optional(),
    description: z.string(),
    /** One line between the title and the description on the project page. */
    tagline: z.string().optional(),
    /**
     * README-style badges as text, under the description. Only facts that
     * change with a release (version, Python range, license): CI status and
     * coverage go stale between edits.
     */
    facts: z
      .array(z.object({ label: z.string(), value: z.string() }))
      .default([]),
    publishedAt: z.string(),
    updatedAt: z.string().optional(),
    tags: z.array(z.string()),
    /**
     * `/projects/<slug>/cover.webp`, 1600×900: the page hero. The share card
     * reads a 1200×675 `cover.jpg` beside it. Without one, both keep the
     * generated art.
     */
    image: z.string().optional(),
    /**
     * A wide README banner, drawn with its own frame, for the hero when there
     * is no `image`. `lightSrc` replaces `src` in the light theme. Files live
     * in `/projects/<slug>/`; `width` and `height` match the SVG's viewBox.
     * It links to `liveLink` and is hidden on phones, where its text is too small.
     */
    banner: z
      .object({
        src: z.string(),
        lightSrc: z.string().optional(),
        width: z.number().int().positive(),
        height: z.number().int().positive(),
        alt: z.string(),
      })
      .optional(),
    githubLink: z.string().optional(),
    liveLink: z.string().optional(),
    /** CTA text for `liveLink`; see `liveLabel()` for the default. */
    liveLabel: z.string().optional(),
    featured: z.boolean().default(false),
    /** Place on /projects, lowest first. Pages without one come last, newest first. */
    order: z.number().int().positive().optional(),
    category: z.enum([
      "Developer Tools",
      "Model Serving",
      "Computer Vision & Medical AI",
    ]),
  }),
  transform: async (document, context) => {
    // GFM for tables, which project pages use.
    const mdx = await compileMDX(context, document, {
      remarkPlugins: [remarkGfm],
      rehypePlugins,
    });
    return { ...document, mdx, toc: contentToc(document.content) };
  },
});

/**
 * Links to what the course publishes (slides, readings, labs). Links only,
 * never copies. `lecture` is the position in the lecture list, counting from
 * 1; leave it out for course-wide links.
 */
const materialsSchema = z
  .array(
    z.object({
      kind: z.enum(MATERIAL_KINDS),
      url: z.url(),
      lecture: z.number().int().positive().optional(),
      /** Defaults to the kind's label; readings fall back to their source. */
      label: z.string().optional(),
    }),
  )
  .default([]);

/**
 * "playlist" keeps YouTube's order instead of sorting by upload date;
 * "reverse" flips it, for playlists that list the newest lecture first;
 * "number" sorts by the lecture number in each title, untitled extras last,
 * for playlists that are out of order either way.
 */
const playlistOrderSchema = z
  .enum(["published", "playlist", "reverse", "number"])
  .default("published");

/**
 * Leaves out videos whose YouTube title contains any of these, ignoring
 * case: a second recording of each lecture, say.
 */
const hideSchema = z.array(z.string()).default([]);

/**
 * My titles for videos whose own title doesn't say what the lecture is,
 * keyed by video ID.
 */
const titlesSchema = z.record(z.string(), z.string()).default({});

const Resource = defineCollection({
  name: "Resource",
  directory: "src/content/resources",
  include: "*.md",
  onSuccess: (docs) =>
    allFilesLoaded("src/content/resources", ".md", docs.length),
  schema: z.object({
    content: z.string(),
    title: z.string(),
    /** Optional with `editions`: the first edition's url stands in. */
    url: z.url().optional(),
    kind: z.enum(RESOURCE_KINDS),
    /** Institution or publisher, e.g. "Stanford". */
    source: z.string(),
    /** Instructors or authors, as the source names them. */
    people: z.array(z.string()).default([]),
    /** The offering linked to, e.g. "Fall 2026" or "2017". */
    term: z.string().optional(),
    /** One factual sentence on what it covers. */
    tldr: z.string(),
    topics: z.array(z.enum(RESOURCE_TOPICS)).min(1),
    /**
     * ISO date it went on the list; newest sort first within a group. An
     * optional local time orders entries added on the same day.
     */
    added: z.union([z.iso.date(), z.iso.datetime({ local: true })]),
    status: z.enum(RESOURCE_STATUSES).optional(),
    /** One line in my own words on why it's here. */
    note: z.string().optional(),
    /** Lecture or talk recordings are public. */
    video: z.boolean().default(false),
    featured: z.boolean().default(false),
    /** Blogs: the posts to start with, newest first. */
    posts: z
      .array(
        z.object({
          title: z.string(),
          url: z.url(),
          date: z.iso.date(),
          tldr: z.string(),
        }),
      )
      .default([]),
    /**
     * The big word on the card's cover, for entries whose title doesn't
     * start with a course code: an acronym ("SRE") or an author's surname.
     */
    cover: z.string().optional(),
    // Course pages (/resources/[slug]). An entry gets one when it has a
    // playlist or notes in its body.
    /** YouTube playlist ID; `bun run sync:youtube` fetches its lectures. */
    playlist: z.string().optional(),
    playlistOrder: playlistOrderSchema,
    hide: hideSchema,
    titles: titlesSchema,
    /** How many lectures I've watched, shown as my progress. */
    watched: z.number().int().nonnegative().optional(),
    /** Who it suits, and when to skip it, in a sentence each. */
    forWho: z.string().optional(),
    skipIf: z.string().optional(),
    prereqs: z.array(z.string()).default([]),
    materials: materialsSchema,
    /**
     * Terms of a course, newest first; the first is the default. Replaces
     * the top-level `term`, `playlist`, `materials`, `hide` and `titles`.
     * The page switches between them with `?term=fall-2024`.
     */
    editions: z
      .array(
        z.object({
          term: z.string(),
          url: z.url(),
          /** Without one, the edition is a link out to `url`. */
          playlist: z.string().optional(),
          playlistOrder: playlistOrderSchema,
          materials: materialsSchema,
          /** Only when it differs from the course's `people`. */
          people: z.array(z.string()).optional(),
          hide: hideSchema,
          titles: titlesSchema,
        }),
      )
      .min(1)
      .optional(),
  }),
  transform: async (document, context) => {
    const notes = document.content.trim()
      ? await compileMarkdown(context, document, { rehypePlugins })
      : null;
    const editions = normaliseEditions(
      document,
      `src/content/resources/${document._meta.filePath}`,
    );
    const {
      playlist: _playlist,
      playlistOrder: _order,
      materials: _materials,
      hide: _hide,
      titles: _titles,
      ...rest
    } = document;
    // The default edition's url and term stand for the course on cards.
    const [first] = editions;
    return {
      ...rest,
      url: rest.url ?? first.url,
      term: first.term,
      editions,
      notes,
      hasPage: Boolean(editions.some((e) => e.playlist) || notes),
    };
  },
});

const pathStep = z.object({
  /** A resource's file name, without `.md`. */
  resource: z.string(),
  /** One line on why it comes at this point. */
  why: z.string(),
});

/**
 * A route through resources in an order I chose. `getPaths()` checks each
 * step's slug against the resources, so a typo fails the build.
 */
const LearningPath = defineCollection({
  name: "LearningPath",
  directory: "src/content/paths",
  include: "*.md",
  onSuccess: (docs) => allFilesLoaded("src/content/paths", ".md", docs.length),
  schema: z.object({
    content: z.string(),
    title: z.string(),
    /** One sentence on where the path gets you. */
    promise: z.string(),
    forWho: z.string(),
    /** Who should start here, in one short line for the /resources panel. */
    startIf: z.string().max(45),
    /** Position on /resources, lowest first. */
    order: z.number().int().default(100),
    steps: z.array(pathStep).default([]),
    /** In place of `steps`, for a longer path: steps under headings. */
    stages: z
      .array(
        z.object({
          title: z.string(),
          /** One sentence on what you can do after the stage. */
          goal: z.string(),
          steps: z.array(pathStep).min(1),
        }),
      )
      .default([]),
  }),
  transform: async (document, context) => {
    const intro = document.content.trim()
      ? await compileMarkdown(context, document, { rehypePlugins })
      : null;
    return {
      ...document,
      ...flattenStages({ slug: document._meta.path, ...document }),
      intro,
    };
  },
});

export default defineConfig({
  content: [BlogPost, Project, Resource, LearningPath, Lesson],
});
