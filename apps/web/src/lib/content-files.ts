import { readdir } from "node:fs/promises";

/**
 * For a collection's `onSuccess`: throws when some of its files didn't load.
 * content-collections skips a file whose front matter isn't valid YAML and
 * still finishes the build, so the page would just go missing.
 */
export async function allFilesLoaded(
  directory: string,
  extension: string,
  loaded: number,
) {
  const files = (await readdir(directory)).filter(
    (file) => file.endsWith(extension) && !file.startsWith("."),
  );
  if (files.length !== loaded) {
    throw new Error(
      `${directory} has ${files.length} files but ${loaded} loaded. Look for an error above, or for invalid YAML in the front matter, such as an unquoted ": ".`,
    );
  }
}
