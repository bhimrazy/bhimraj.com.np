/**
 * The site's own courses. A course is a TS module rather than a collection:
 * it is one record with nested stages, imported by client components too.
 * Lessons are MDX files in `src/content/courses/<slug>/`.
 */

export type Stage = {
  n: number;
  /** What the learner has at the end of this stage, as a short name. */
  title: string;
  /** The ideas the stage teaches. */
  ideas: string;
  /** One sentence on what the learner can do, or has built, by the end. */
  can: string;
  /** "local" stages need tools installed; the rest run in the browser. */
  where: "browser" | "local";
  /** "writing": no lessons out yet, but next in line; pages say "being written". */
  status: "written" | "writing" | "planned";
  /** Off the main line; nothing later depends on it. */
  optional?: true;
};

export type Course = {
  /** Key in IndexedDB and analytics; prefixed so it can't meet a resource slug. */
  id: string;
  slug: string;
  title: string;
  promise: string;
  /** Its entry in the Learn menu. */
  menu: { label: string; note: string };
  forWho: string;
  /** For structured data: the level and what to know before starting. */
  level: "Beginner" | "Intermediate" | "Advanced";
  prerequisites: string[];
  /** Draft: pages render but stay out of search, the sitemap and llms.txt. */
  status: "draft" | "live";
  /** Rust courses: the stable release the lessons are checked against. */
  rustVersion?: string;
  /**
   * Slug of an optional lesson listed before stage 1 as "Primer". It stays
   * out of the Next/Previous chain; its own Next is the first lesson.
   */
  primer?: string;
  stages: Stage[];
};

export const rustCourse: Course & { rustVersion: string } = {
  id: "learn/rust",
  slug: "rust",
  title: "Learn Rust by building a tokenizer",
  promise:
    "For Python developers. You build a byte-pair tokenizer, the kind behind GPT-style models, one small step at a time, and finish by importing it from Python.",
  menu: { label: "Rust", note: "For Python developers" },
  forWho:
    "You write Python and are at home with functions, dicts and classes. No C or systems background needed.",
  level: "Beginner",
  prerequisites: ["Python"],
  status: "live",
  rustVersion: "1.100",
  primer: "bpe-in-five-minutes",
  stages: [
    {
      n: 1,
      title: "Count the words",
      ideas:
        "Variables, loops, HashMap, Vec, functions, tests, reading compiler errors",
      can: "Your tokenizer splits text into words, counts each one and prints the five most common.",
      where: "browser",
      status: "written",
    },
    {
      n: 2,
      title: "Turn text into token ids",
      ideas: "Structs, enums, match, Option, Result",
      can: "Your tokenizer turns text into byte ids and back, and says why when it can't.",
      where: "browser",
      status: "written",
    },
    {
      n: 3,
      title: "Merge the most common pair",
      ideas: "Ownership and borrowing",
      can: "Your tokenizer finds the most common pair of tokens, merges it, and repeats: it learns its first merges.",
      where: "browser",
      status: "written",
    },
    {
      n: 4,
      title: "Make it a real tokenizer",
      ideas: "Closures, iterators, traits, generics, lifetimes",
      can: "Your tokenizer encodes new text with the merges it learned, behind one Tokenizer interface.",
      where: "browser",
      status: "written",
    },
    {
      n: 5,
      title: "Save, load and test it",
      ideas: "Cargo, modules, serde, error types, property tests",
      can: "Your tokenizer is a cargo project that saves its merges to a file, loads them back, and has property tests for the round trip.",
      where: "local",
      status: "written",
    },
    {
      n: 6,
      title: "Make it fast",
      ideas: "Measuring, rayon, RefCell, Mutex, Sync",
      can: "Your tokenizer trains on every core and remembers what it has encoded, and you know what each change gained.",
      where: "local",
      status: "written",
    },
    {
      n: 7,
      title: "Use it from Python",
      ideas: "PyO3, maturin",
      can: "Your tokenizer installs into Python and gives the same ids as the pure-Python version, faster.",
      where: "local",
      status: "written",
    },
    {
      // Numbered for anchors only; shown as "+".
      n: 8,
      title: "Extras",
      ideas: "Side trips for the curious",
      can: "Nothing in the main line depends on them.",
      where: "browser",
      status: "planned",
      optional: true,
    },
  ],
};

export const llmServerCourse: Course = {
  id: "learn/llm-server",
  slug: "llm-server",
  title: "How an LLM server works",
  promise:
    "An LLM is the AI behind a chat like ChatGPT. Run the server it lives on, first by hand in four short games, then with your own Python, and find out why answers start late, slow down or freeze.",
  menu: { label: "LLM servers", note: "Run one by hand, then in Python" },
  forWho:
    "You use an AI chat, build an app on one or run a model at home, and want to know why it is fast one day and slow the next.",
  level: "Beginner",
  prerequisites: [],
  status: "draft",
  stages: [
    {
      n: 1,
      title: "Run the server by hand",
      ideas:
        "Prefill and decode, KV cache, prefix caching, continuous batching, chunked prefill",
      can: "You can say why an answer is slow to start, slow to write or stuck, and what a server can do about it.",
      where: "browser",
      status: "written",
    },
    {
      n: 2,
      title: "Write your own in Python",
      ideas:
        "Continuous batching, chunked prefill, latency targets, percentiles, goodput",
      can: "Your own Python program makes the decisions you made by hand, against a pretend model that needs no GPU.",
      where: "local",
      status: "written",
    },
    {
      n: 3,
      title: "Run out of memory",
      ideas: "KV blocks, admission, preemption, prefix sharing, sizing memory",
      can: "Your program keeps serving when the notes no longer fit.",
      where: "local",
      status: "written",
    },
    {
      n: 4,
      title: "Put a real model behind it",
      ideas: "Measuring, predicting, finding the gap, streaming over HTTP",
      can: "Your program serves a real model on your own machine, and you can explain where your prediction was off.",
      where: "local",
      status: "written",
    },
  ],
};

/** Every course, in the order /learn lists them. */
export const courses: Course[] = [rustCourse, llmServerCourse];
