import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { allFilesLoaded } from "@/lib/content-files";

describe("allFilesLoaded", () => {
  let directory: string;
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "content-"));
    for (const file of ["a.md", "b.md", ".DS_Store", ".draft.md"]) {
      await writeFile(join(directory, file), "");
    }
  });
  afterEach(() => rm(directory, { recursive: true }));

  it("passes when every content file loaded, ignoring other files", async () => {
    await expect(allFilesLoaded(directory, ".md", 2)).resolves.toBeUndefined();
  });

  it("fails the build when a file was skipped", async () => {
    await expect(allFilesLoaded(directory, ".md", 1)).rejects.toThrow(
      "has 2 files but 1 loaded",
    );
  });
});
