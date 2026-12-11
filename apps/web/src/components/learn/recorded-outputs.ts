import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { RecordedOutput } from "./runner/playground";

const COURSES_DIR = join(process.cwd(), "src/content/courses");

let cache: Record<string, RecordedOutput> | null = null;

/**
 * Every course's `outputs.json` (written by `scripts/check-rust.ts`), merged:
 * keys are hashes of the code sent, so they can't collide. A course without
 * the file has no recorded outputs. Synchronous on purpose: lesson pages are
 * prerendered, and an awaited read would count as uncached data.
 */
function allOutputs(): Record<string, RecordedOutput> {
  // Re-read in development, where the checker may rewrite the files.
  if (cache && process.env.NODE_ENV === "production") return cache;
  let dirs: string[] = [];
  try {
    dirs = readdirSync(COURSES_DIR);
  } catch {}
  cache = Object.assign(
    {},
    ...dirs.map((dir) => {
      try {
        return JSON.parse(
          readFileSync(join(COURSES_DIR, dir, "outputs.json"), "utf8"),
        ) as Record<string, RecordedOutput>;
      } catch {
        return {};
      }
    }),
  );
  return cache as Record<string, RecordedOutput>;
}

/** The recorded output for exactly this code; same key as `codeHash()`. */
export function recordedOutput(code: string): RecordedOutput | undefined {
  return allOutputs()[createHash("sha256").update(code).digest("hex")];
}
