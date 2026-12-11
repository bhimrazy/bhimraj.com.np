import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** One entry of a course's `outputs.json`, written by the lesson checker. */
export type RecordedOutput = {
  stdout: string;
  /** The part of stderr a learner sees (no cargo noise). */
  stderr: string;
  success: boolean;
  rustVersion?: string;
};

const COURSES = join(process.cwd(), "src/content/courses");

let cache: Map<string, RecordedOutput> | null = null;

// Sync reads: lesson pages are prerendered, and Cache Components treats an
// awaited file read in render as dynamic data.
function loadOutputs(): Map<string, RecordedOutput> {
  if (cache) return cache;
  cache = new Map();
  if (!existsSync(COURSES)) return cache;
  for (const course of readdirSync(COURSES)) {
    const file = join(COURSES, course, "outputs.json");
    if (!existsSync(file)) continue;
    const outputs = JSON.parse(readFileSync(file, "utf8")) as Record<
      string,
      RecordedOutput
    >;
    for (const [hash, output] of Object.entries(outputs)) {
      cache.set(hash, output);
    }
  }
  return cache;
}

/**
 * The output the checker recorded for this exact code, if any. Keyed like
 * the checker's `outputs.json`: sha256 hex of the code sent to the Playground.
 */
export function findRecordedOutput(code: string): RecordedOutput | null {
  const hash = createHash("sha256").update(code).digest("hex");
  return loadOutputs().get(hash) ?? null;
}
