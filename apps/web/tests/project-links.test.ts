import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const content = join(import.meta.dirname, "../src/content");
const slugs = readdirSync(join(content, "projects")).map((file) =>
  file.replace(/\.md$/, ""),
);

it("every link to a project page has that page", () => {
  const links = readdirSync(content, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.mdx?$/.test(file))
    .flatMap((file) =>
      [
        ...readFileSync(join(content, file), "utf8").matchAll(
          /\]\(\/projects\/([^/.)#?]+)[)#?]/g,
        ),
      ].map(([, slug]) => `${file} -> ${slug}`),
    );
  expect(links.length).toBeGreaterThan(0);
  expect(links.filter((l) => !slugs.includes(l.split(" -> ")[1]))).toEqual([]);
});
