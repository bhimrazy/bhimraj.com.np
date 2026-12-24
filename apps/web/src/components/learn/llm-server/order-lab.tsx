"use client";

import {
  ArrowDownIcon,
  ArrowUpIcon,
  DragHandleDots2Icon,
} from "@radix-ui/react-icons";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { count, seconds } from "@/lib/llm-server/format";
import {
  move,
  PARTS,
  type PartId,
  START,
  secondPrompt,
} from "@/lib/llm-server/order";
import { cn } from "@/lib/utils";
import { Actions, Goals, Lab, Outcome } from "./lab";
import { LABS } from "./labs";
import { useReorder } from "./use-reorder";
import { useRun } from "./use-run";

/** What each part says in the first prompt, and in the second. */
const SAYS: Record<PartId, [string, string]> = {
  clock: ["It is 14:05.", "It is 14:07."],
  rules: ["Answer in plain words. Say where you found it…", ""],
  report: ["The bridge was inspected in March…", ""],
  question: ["What was replaced?", "Who did the work?"],
};

/** Put a prompt in the order that lets the server reuse most of it. */
export function OrderLab() {
  const [order, setOrder] = useState<PartId[]>(START);
  const [said, setSaid] = useState("");
  const [last, setLast] = useState<number | null>(null);
  const { kept, read, reused, ms, ok } = secondPrompt(order);
  const { phase, now, start, skip, reset } = useRun(ms);
  const sent = phase !== "ready";
  const caption = useId();

  const change = (id: PartId, by: -1 | 1) => {
    if (phase === "playing") return;
    const next = move(order, id, by);
    setOrder(next);
    setSaid(`${PARTS[id].name} is now part ${next.indexOf(id) + 1} of 4.`);
    if (sent) reset();
  };
  const { list, dragging, grab, press } = useReorder(order, change);

  // Tokens of the second prompt read so far, spread over the parts in order.
  const progress = sent ? Math.min(1, now / ms) * read : 0;

  return (
    <Lab
      title={LABS.OrderLab.title}
      phase={phase}
      task="With every question, this app sends the model these four parts. The server read them two minutes ago and kept notes. Send the next question and watch what it reads again. Then find a better order."
      note="Notes are what the server worked out while reading. As long as they are good, it doesn't have to read that text again."
    >
      <Goals
        goals={[
          {
            text: "The next answer starts within half a second",
            got: seconds(ms),
            ok: phase === "done" ? ok : undefined,
          },
        ]}
      />

      <div data-outcome className="space-y-5">
        <div data-watch>
          <p id={caption} className="mb-2 text-sm text-site-text-secondary">
            The prompt: everything the model is sent
          </p>
          <ol ref={list} aria-labelledby={caption} className="space-y-1.5">
            {order.map((id, i) => {
              const part = PARTS[id];
              const reuse = kept.includes(id);
              const before = order
                .slice(kept.length, i)
                .reduce((n, p) => n + PARTS[p].tokens, 0);
              const share = reuse
                ? 0
                : Math.max(0, Math.min(1, (progress - before) / part.tokens));
              const changed = sent && part.changes;
              return (
                <li
                  key={id}
                  data-row={id}
                  className={cn(
                    "relative flex items-center gap-1 overflow-hidden rounded-lg border bg-site-bg pr-3 dark:border-white/8",
                    dragging === id
                      ? "z-10 border-site-accent shadow-lg/10 dark:border-site-accent"
                      : "border-site-border",
                  )}
                >
                  {/* Fills while the server reads this part again. */}
                  <span
                    aria-hidden
                    className="absolute inset-0 origin-left bg-site-accent-subtle"
                    style={{ transform: `scaleX(${share})` }}
                  />
                  <span
                    aria-hidden
                    onPointerDown={grab(id)}
                    className="relative flex h-14 w-9 shrink-0 cursor-grab touch-none items-center justify-center text-site-text-tertiary active:cursor-grabbing max-[22rem]:w-3 max-[22rem]:[&>svg]:hidden"
                  >
                    <DragHandleDots2Icon className="size-4" />
                  </span>
                  <span className="relative min-w-0 flex-1 py-2">
                    <span className="block text-sm font-medium text-site-text">
                      {part.name}
                    </span>
                    <span
                      className={cn(
                        "block truncate text-xs",
                        changed
                          ? "text-site-accent-text"
                          : "text-site-text-secondary",
                      )}
                    >
                      {SAYS[id][changed ? 1 : 0]}
                    </span>
                  </span>
                  <span className="relative shrink-0 text-right font-mono text-2xs text-site-text-secondary">
                    <span className="block text-site-text-tertiary">
                      {count(part.tokens)} tokens
                    </span>
                    {!sent
                      ? "notes kept"
                      : reuse
                        ? "notes used"
                        : part.changes
                          ? "changed"
                          : share < 1
                            ? "to read"
                            : "read again"}
                  </span>
                  <span className="relative -mr-1.5 ml-1.5 flex shrink-0">
                    {([-1, 1] as const).map((by) => (
                      <Button
                        key={by}
                        type="button"
                        variant="ghost"
                        size="icon"
                        data-move={`${id}${by}`}
                        aria-label={`Move ${part.name} ${by === -1 ? "up" : "down"}`}
                        aria-disabled={
                          phase === "playing" || (by === -1 ? i === 0 : i === 3)
                        }
                        onClick={press(id, by)}
                        className="text-site-text-secondary aria-disabled:opacity-30 pointer-coarse:h-11 [&_svg]:size-3.5"
                      >
                        {by === -1 ? <ArrowUpIcon /> : <ArrowDownIcon />}
                      </Button>
                    ))}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
        <p aria-live="polite" className="sr-only">
          {said}
        </p>

        <Actions
          phase={phase}
          go="Send the next question"
          onGo={() => {
            setLast(ms);
            start();
          }}
          onSkip={skip}
          quiet={phase === "done" && ok}
          status={
            phase === "playing"
              ? `waiting ${seconds(now)}`
              : phase === "done"
                ? `first word after ${seconds(ms)}`
                : last !== null
                  ? `last time: ${seconds(last)}`
                  : null
          }
        />

        <Outcome finished={phase === "done" && ok}>
          {phase === "done" && (
            <p>
              <strong>
                {reused === 0
                  ? "None of the notes could be used."
                  : `The notes for ${count(reused)} tokens were used.`}
              </strong>{" "}
              {ok
                ? `Only the clock and the question were read: ${read} tokens instead of 1,530.`
                : `The notes are good only up to the first thing that changed, and here that is the ${PARTS[order[kept.length]].name.toLowerCase()}, in place ${kept.length + 1}. Everything after it is read again, even the parts that stayed the same: ${count(read)} tokens. Move the parts and send again.`}
            </p>
          )}
        </Outcome>
      </div>
    </Lab>
  );
}
