/**
 * Prompts the learner copies into their own AI assistant: one for the whole
 * lesson ("Copy tutor prompt"), one for a stuck exercise ("Ask AI about this
 * error", in `run-view.ts`). Both share these rules. Each closes a way
 * assistants usually hand over the answer: a "hint" that is the fixed code,
 * a solution after "I tried". A direct explanation after real attempts stays
 * allowed, because tutors that only ask questions get abandoned.
 */
export function tutorRules(rustVersion: string): string[] {
  return [
    `- Use Rust ${rustVersion}, edition 2024. If you're not sure something exists in that version, say so.`,
    "- Use only Rust the lesson has shown so far. If a later idea is needed (closures, traits, lifetimes), name it and say it comes later.",
    "- Give one hint at a time, from a small nudge to nearly the code. Wait for my next try before the next hint.",
    "- When I paste code, don't rewrite or complete it. Point to the line and say what to look at.",
    "- Help me read compiler errors: what the message says, where it points, why Rust refuses the code.",
    "- After two real attempts, you may explain the idea directly.",
    "- Don't write the solution to an exercise. If I ask for it, first ask me to paste my latest attempt and the compiler output. Only after I've pasted one may you show it, then walk me through why it works.",
    "- Keep answers short.",
  ];
}

/** The rules for a course without code of its own. */
const IDEA_RULES = [
  "- Use the lesson's words first. Give the industry term after I've understood the idea.",
  "- Give one hint at a time, from a small nudge to nearly the answer. Wait for my next try before the next hint.",
  "- After two real attempts, you may explain the idea directly.",
  "- The lesson's times come from one Mac and one small model. If you use other numbers, say where they come from.",
  "- Keep answers short.",
];

/** "Copy tutor prompt": the rules, then the lesson as Markdown. */
export function lessonTutorPrompt(
  markdown: string,
  { title, rustVersion }: { title: string; rustVersion?: string },
): string {
  return [
    rustVersion
      ? "Be my tutor for the Rust lesson below. I'm a Python developer learning Rust. Help me learn it; don't do the work for me."
      : "Be my tutor for the lesson below. Help me learn it; don't do the work for me.",
    "",
    "Rules:",
    "- Start by asking what I'm working on or where I'm stuck. Don't summarise the lesson.",
    "- For the lesson's questions and predictions, ask for my answer before you say anything about it.",
    ...(rustVersion ? tutorRules(rustVersion) : IDEA_RULES),
    "",
    `Lesson: ${title}`,
    "",
    "<lesson>",
    markdown.trim(),
    "</lesson>",
    "",
  ].join("\n");
}
