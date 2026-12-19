import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The CI link check resolves root-relative links as files under public/, so
// it skips /learn/ pages; this test checks them against the lesson files.
const coursesDir = new URL("../src/content/courses/", import.meta.url);

const courses = readdirSync(coursesDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

function resolves(path: string): boolean {
  const [course, lesson, ...rest] = path
    .replace(/^\/learn\/?/, "")
    .split("/")
    .filter(Boolean);
  if (!course || rest.length > 0 || !courses.includes(course)) return false;
  return !lesson || existsSync(new URL(`${course}/${lesson}.mdx`, coursesDir));
}

const links = courses.flatMap((course) =>
  readdirSync(new URL(`${course}/`, coursesDir))
    .filter((file) => file.endsWith(".mdx"))
    .flatMap((file) => {
      const source = readFileSync(
        new URL(`${course}/${file}`, coursesDir),
        "utf8",
      );
      return [
        ...source.matchAll(/(?:\]\(|href=["'])(\/learn[^)\s"'#?]*)/g),
      ].map((match) => ({
        file: `${course}/${file}`,
        path: match[1] as string,
      }));
    }),
);

describe("links between course pages", () => {
  it("resolve to a course home or an existing lesson", () => {
    const broken = links.filter((link) => !resolves(link.path));
    expect(broken).toEqual([]);
  });

  it("recognise real and missing lessons", () => {
    expect(resolves("/learn/rust")).toBe(true);
    expect(resolves("/learn/rust/first-run")).toBe(true);
    expect(resolves("/learn/rust/no-such-lesson")).toBe(false);
    expect(resolves("/learn/python")).toBe(false);
    expect(resolves("/learn")).toBe(false);
  });
});
