import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { RecordedOutput } from "./runner/playground";

type Outputs = Record<string, RecordedOutput>;

let cache: Outputs | null = null;

function coursesDir(): string | null {
  // Next runs from apps/web; tests and some tools run from the repo root.
  // Literal paths, so the server trace includes just these folders.
  const candidates = [
    join(process.cwd(), "src/content/courses"),
    join(process.cwd(), "apps/web/src/content/courses"),
  ];
  return candidates.find((dir) => existsSync(dir)) ?? null;
}

/** One course's file; a course without one has no recorded outputs. */
function readCourse(file: string): Outputs {
  if (!existsSync(file)) return {};
  const text = readFileSync(file, "utf8");
  try {
    return JSON.parse(text) as Outputs;
  } catch (error) {
    // Fails the prerender, so a broken file can't ship as "no outputs".
    throw new Error(`${file} is not valid JSON: ${(error as Error).message}`, {
      cause: error,
    });
  }
}

/**
 * Every course's `outputs.json` (written by `scripts/check-rust.ts`), merged:
 * keys are hashes of the code sent, so they can't collide. Synchronous on
 * purpose: lesson pages are prerendered, and an awaited read would count as
 * uncached data.
 */
function allOutputs(): Outputs {
  // Re-read in development, where the checker may rewrite the files.
  if (cache && process.env.NODE_ENV === "production") return cache;
  const dir = coursesDir();
  if (!dir) {
    const message = `recorded outputs: no src/content/courses under ${process.cwd()}`;
    // At build time this is a broken setup; at request time (a page that
    // wasn't prerendered) the source files may simply not be deployed.
    if (process.env.NEXT_PHASE === "phase-production-build") {
      throw new Error(message);
    }
    console.warn(message);
    cache = {};
    return cache;
  }
  cache = Object.assign(
    {},
    ...readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => readCourse(join(dir, entry.name, "outputs.json"))),
  ) as Outputs;
  return cache;
}

/** The recorded output for exactly this code; same key as `codeHash()`. */
export function recordedOutput(code: string): RecordedOutput | undefined {
  return allOutputs()[createHash("sha256").update(code).digest("hex")];
}
