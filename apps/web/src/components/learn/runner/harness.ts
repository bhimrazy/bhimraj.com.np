/**
 * Builds the program a test-checked exercise sends to rustc. Shared by the
 * browser runner and `scripts/check-rust.ts` so the two cannot drift.
 */

/** The hidden test module's name; unlikely to clash with a learner's `mod tests`. */
const CHECKS_MODULE = "__checks";

const normalise = (code: string) => code.replace(/\r\n?/g, "\n").trimEnd();

/**
 * Learner code first, then the exercise's `#[test]` fns in a module, so
 * learner line numbers in diagnostics match the editor. The tests are not
 * re-indented: that would change the contents of multi-line string literals.
 * `unused_imports` is allowed because `use super::*` warns while the learner
 * has written nothing the tests use.
 */
export function assembleTestProgram(learnerCode: string, tests: string) {
  return `${normalise(learnerCode)}

#[cfg(test)]
#[allow(unused_imports)]
mod ${CHECKS_MODULE} {
use super::*;

${normalise(tests)}
}
`;
}

/** Lines of learner code in an assembled program; spans past it are in the checks. */
export function learnerLineCount(learnerCode: string) {
  const code = normalise(learnerCode);
  return code === "" ? 0 : code.split("\n").length;
}

/**
 * Names of the `#[test]` fns in a tests fence, in order, for the checklist
 * shown before the first check. Other attributes may come before or after `#[test]`.
 */
export function testNames(tests: string): string[] {
  const re = /((?:#\[[^\]]*\]\s*)+)fn\s+([A-Za-z_][A-Za-z0-9_]*)/g;
  // Commented-out tests never run, so they must not reach the checklist.
  const code = normalise(tests)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");
  return Array.from(code.matchAll(re)).flatMap((m) =>
    /#\[test\]/.test(m[1]) ? [m[2]] : [],
  );
}
