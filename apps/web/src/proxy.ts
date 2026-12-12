import { type NextRequest, NextResponse } from "next/server";
import { getPost } from "@/components/blog/posts";
import { getSortedProjects } from "@/components/projects/projects";
import { getPath, getResource } from "@/components/resources/resources";

const exists: Record<string, (slug: string) => boolean> = {
  blog: (slug) => Boolean(getPost(slug)),
  projects: (slug) => getSortedProjects().some((p) => p._meta.path === slug),
  resources: (slug) => Boolean(getResource(slug)?.hasPage),
  paths: (slug) => Boolean(getPath(slug)),
};

/**
 * Unknown slugs get their 404 here. Letting the page call notFound() after
 * the static shell has been sent returns an empty HTML document instead.
 */
export function proxy(request: NextRequest) {
  const parts = request.nextUrl.pathname.split("/").filter(Boolean);
  const section = parts.length === 3 ? parts[1] : parts[0];
  const slug = parts[parts.length - 1];
  if (exists[section]?.(slug)) return NextResponse.next();
  return NextResponse.rewrite(new URL("/_not-found", request.url));
}

export const config = {
  matcher: [
    "/blog/:slug",
    "/projects/:slug",
    "/resources/:slug",
    "/resources/paths/:slug",
  ],
};
