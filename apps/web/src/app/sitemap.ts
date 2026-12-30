import {
  allBlogPosts,
  allLearningPaths,
  allLessons,
  allProjects,
  allResources,
} from "content-collections";
import type { MetadataRoute } from "next";
import {
  courseHref,
  learnIndexPaths,
  liveCourses,
  sitemapPaths,
} from "@/components/learn/catalog";
import { courses, rustCourse } from "@/components/learn/courses";
import { labs } from "@/components/learn/labs";
import { groupsOf } from "@/components/resources/catalogue";
import { TOPIC_GROUPS } from "@/components/resources/taxonomy";
import { siteConfig } from "@/config/site";
import { latestDate } from "@/lib/lastmod";

// lastModified comes from content dates only; `new Date()` would mark every
// page changed on each build. Pages with no content date (home, /about,
// /oss, /research, paths) get none.

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = siteConfig.url.replace(/\/$/, "");

  const staticUrls = [
    { path: "" },
    { path: "about" },
    {
      path: "blog",
      lastModified: latestDate(
        allBlogPosts.map((p) => p.updatedAt || p.publishedAt),
      ),
    },
    {
      path: "projects",
      lastModified: latestDate(
        allProjects.map((p) => p.updatedAt || p.publishedAt),
      ),
    },
    { path: "oss" },
    { path: "research" },
    {
      path: "resources",
      lastModified: latestDate(allResources.map((r) => r.added)),
    },
  ].map(({ path, lastModified }) => ({
    url: `${baseUrl}/${path}`,
    ...(lastModified && { lastModified }),
  }));

  const postUrls = allBlogPosts.map((post) => ({
    url: `${baseUrl}/blog/${post._meta.path}`,
    lastModified: new Date(post.updatedAt || post.publishedAt),
  }));

  const projectUrls = allProjects.map((project) => ({
    url: `${baseUrl}/projects/${project._meta.path}`,
    lastModified: new Date(project.updatedAt || project.publishedAt),
  }));

  const resourceUrls = allResources
    .filter((resource) => resource.hasPage)
    .map((resource) => ({
      url: `${baseUrl}/resources/${resource._meta.path}`,
      lastModified: new Date(resource.added),
    }));

  const topicUrls = TOPIC_GROUPS.flatMap((group) => {
    const entries = allResources.filter((r) =>
      groupsOf(r.topics).includes(group),
    );
    if (entries.length === 0) return [];
    return [
      {
        url: `${baseUrl}/resources/topics/${group}`,
        lastModified: latestDate(entries.map((r) => r.added)),
      },
    ];
  });

  const pathUrls = allLearningPaths.map((path) => ({
    url: `${baseUrl}/resources/paths/${path._meta.path}`,
  }));

  // Drafts stay out.
  const courseUrls = [
    ...learnIndexPaths([...courses, ...labs]),
    ...sitemapPaths(rustCourse, allLessons),
    ...liveCourses(labs).map(courseHref),
  ].map((path) => ({
    url: `${baseUrl}${path}`,
  }));

  return [
    ...staticUrls,
    ...postUrls,
    ...projectUrls,
    ...resourceUrls,
    ...topicUrls,
    ...pathUrls,
    ...courseUrls,
  ];
}
