import type { Run } from "@/lib/llm-server/run";
import type { Lane } from "./ribbon";

/** The server's steps, and when words reached each person. */
export function lanesOf(result: Run): Lane[] {
  const [you, ben] = result.people;
  const ticks = (at: number[], tone: "you-read" | "ben-read") =>
    at.map((t) => ({ from: t - 22, to: t, tone }));
  return [
    {
      name: "Server",
      blocks: result.steps.map((s) => {
        const reading = s.work.find((w) => w.read > 0);
        return {
          from: s.from,
          to: s.to,
          tone: reading
            ? reading.id === "ben"
              ? "ben-read"
              : "you-read"
            : "you-write",
        };
      }),
    },
    { name: "Your words", blocks: ticks(you.words, "you-read") },
    { name: "Ben's words", blocks: ticks(ben.words, "ben-read") },
  ];
}
