import { blog } from "@/config/blog";
import { siteConfig } from "@/config/site";

export type LlmsPost = { title: string; description: string; slug: string };
export type LlmsProject = { title: string; description: string; slug: string };
export type LlmsPath = {
  title: string;
  promise: string;
  slug: string;
  /** Step titles, in order. */
  steps: string[];
};

export type LlmsCourse = {
  title: string;
  promise: string;
  /** Path of the course home, e.g. "/learn/rust". */
  path: string;
  /** Lesson titles, in order. */
  lessons: string[];
};

/**
 * Plain-text index of who Bhimraj is and where to find key pages, posts
 * and projects (the `llms.txt` convention).
 */
export function buildLlmsTxt(input: {
  posts: LlmsPost[];
  projects: LlmsProject[];
  paths: LlmsPath[];
  /** Live courses only; drafts stay out. */
  courses: LlmsCourse[];
}): string {
  const baseUrl = siteConfig.url.replace(/\/$/, "");

  const lines: string[] = [
    `# ${siteConfig.author.name}`,
    "",
    `> ${siteConfig.description}`,
    "",
    `${siteConfig.author.name} (${siteConfig.author.handle}) is a software engineer at Fetchly Labs and an open-source contributor at Lightning AI, working on PyTorch Lightning, LitServe, LitData and LitGPT. IEEE-published researcher in computer vision and deep learning, based in Kathmandu, Nepal.`,
    "",
    "## Pages",
    "",
    `- [Home](${baseUrl}/): Overview, experience, and highlights.`,
    `- [About](${baseUrl}/about): Background, a year-by-year timeline, toolbox, education, and kind words from the Lightning AI team and fellow maintainers.`,
    `- [Open Source](${baseUrl}/oss): OSS contribution history and stats across Lightning AI projects.`,
    `- [Projects](${baseUrl}/projects): Open-source AI projects: multimodal LLMs, model serving, computer vision, dev tools.`,
    `- [Blog](${baseUrl}/blog): Writing on engineering, open source, and AI.`,
    `- [Research](${baseUrl}/research): An IEEE Access paper and a reading list.`,
    `- [Resources](${baseUrl}/resources): Free courses, books and talks on LLMs, agents, efficient AI, ML systems and SRE, each with a one-line summary.`,
    `- [RSS Feed](${baseUrl}${blog.feed.path})`,
  ];

  if (input.posts.length > 0) {
    lines.push("", "## Recent Posts", "");
    for (const post of input.posts) {
      lines.push(
        `- [${post.title}](${baseUrl}/blog/${post.slug}): ${post.description}`,
      );
    }
  }

  if (input.paths.length > 0) {
    lines.push("", "## Learning paths", "");
    for (const path of input.paths) {
      lines.push(
        `- [${path.title}](${baseUrl}/resources/paths/${path.slug}): ${path.promise} Steps: ${path.steps.join(" → ")}.`,
      );
    }
  }

  if (input.courses.length > 0) {
    lines.push(
      "",
      "## Courses",
      "",
      `- [All courses](${baseUrl}/learn): The site's own courses, with your progress kept in your browser.`,
    );
    for (const course of input.courses) {
      lines.push(
        `- [${course.title}](${baseUrl}${course.path}): ${course.promise} Lessons: ${course.lessons.join(" → ")}.`,
      );
    }
  }

  if (input.projects.length > 0) {
    lines.push("", "## Projects", "");
    for (const project of input.projects) {
      lines.push(
        `- [${project.title}](${baseUrl}/projects/${project.slug}): ${project.description}`,
      );
    }
  }

  lines.push(
    "",
    `Links: GitHub ${siteConfig.links.github} · Twitter ${siteConfig.links.twitter} · LinkedIn ${siteConfig.links.linkedin}`,
  );

  return `${lines.join("\n")}\n`;
}
