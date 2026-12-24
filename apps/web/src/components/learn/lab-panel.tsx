import { Dialog } from "@base-ui/react/dialog";
import { CheckIcon, Cross2Icon, CrossCircledIcon } from "@radix-ui/react-icons";
import { type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { keepUnits } from "@/lib/lab/units";
import { cn } from "@/lib/utils";
import type { Act, Caption, Said } from "./bench/bench";
import { type Card, cardText } from "./bench/card";
import { kicker } from "./chrome";
import { lab, recap } from "./robotics";

/**
 * Beside the scene: one thing at a time, always in the same place. The part
 * being read about, or the last result, or else the lesson's question.
 */
export function LabPanel({
  caption,
  headline,
  task,
  onCloseCard,
  onParts,
}: {
  caption: Caption;
  /** Takes the focus when the last lesson ends. */
  headline: RefObject<HTMLParagraphElement | null>;
  task: RefObject<HTMLElement | null>;
  onCloseCard: () => void;
  onParts: () => void;
}) {
  const { step: at, now, said, card, finished } = caption;
  const step = lab.steps[at];
  const place = `Lesson ${at + 1} of ${lab.steps.length}`;
  const result = card || finished ? null : said;
  const care = result?.tone === "ok" && caption.onward ? step.care : undefined;
  const heading =
    card?.title ?? (finished ? recap.title : (result?.head ?? step.question));

  return (
    <section
      aria-label="This lesson"
      data-tone={result?.past ? undefined : result?.tone}
      className="flex h-66 flex-col gap-2 overflow-y-auto overscroll-contain border-t border-site-border px-4 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] data-[tone=bad]:inset-shadow-[0_3px_var(--color-site-danger)] data-[tone=ok]:inset-shadow-[0_3px_var(--color-site-success)] lg:grid lg:h-44 lg:grid-cols-[minmax(18rem,25rem)_minmax(0,38rem)_minmax(max-content,1fr)] lg:gap-x-10 lg:px-6 lg:py-5 short:flex short:h-auto short:min-h-0 short:border-t-0 short:border-r short:py-3 short:pr-4 short:pl-[max(1rem,env(safe-area-inset-left))] low:h-57 low:gap-1.5 low:pt-2.5 low:pb-2.5 tiny:h-auto"
    >
      <div className="relative pr-9">
        <Dialog.Title
          className={cn(
            "mb-1.5 text-site-text-tertiary low:mb-1",
            result
              ? "text-xs leading-[1.1rem]"
              : cn(kicker, "short:tracking-normal"),
          )}
        >
          <span className={cn(result && "sr-only")}>
            {place}
            <span aria-hidden> · </span>
            {step.name}
          </span>
          {result && (
            <span aria-hidden>{result.past ? "Last try" : step.question}</span>
          )}
        </Dialog.Title>
        <p
          ref={headline}
          tabIndex={-1}
          className={cn(
            "flex gap-2 font-display text-xl leading-tight font-semibold tracking-tight text-balance outline-none lg:text-2xl short:text-lg low:text-lg",
            result?.past && "text-site-text-secondary",
          )}
        >
          {result && !result.past && TONES[result.tone]}
          {keepUnits(heading)}
        </p>
        {card && !card.held && (
          <Button
            variant="muted"
            size="touch"
            aria-label="Close"
            className="absolute -top-2 -right-3 w-11 justify-center px-0"
            onClick={onCloseCard}
          >
            <Cross2Icon aria-hidden />
          </Button>
        )}
      </div>
      <div
        className={cn(
          "leading-snug text-pretty text-site-text-secondary short:pt-0 low:text-sm",
          // Level with the headline, but the summary needs the height.
          !finished && "lg:pt-6.5",
        )}
      >
        {card ? (
          <Part card={card} />
        ) : finished ? (
          <ul className="text-sm lg:space-y-0.5 short:leading-4.5 low:leading-4.5">
            {recap.learned.map((fact) => (
              <li key={fact} className="flex gap-2">
                <CheckIcon
                  aria-hidden
                  className="mt-0.5 size-4 shrink-0 text-site-success"
                />
                {keepUnits(fact)}
              </li>
            ))}
          </ul>
        ) : (
          <p>{keepUnits(result?.body ?? step.given)}</p>
        )}
        {care && (
          <p className="mt-1.5 text-sm leading-snug">
            <span className="font-medium text-site-text">With real parts:</span>{" "}
            {care}
          </p>
        )}
      </div>
      {/* Read out as they change: first what happened, then what to do. */}
      <div className="sr-only">
        <p role="status">
          {card
            ? cardText(card)
            : result &&
              `${result.head}. ${result.body} ${care ? `With real parts: ${care}` : ""}`}
        </p>
        <p role="status">{!finished && now}</p>
      </div>
      {/* By lesson: a new one starts on its task, not on its buttons. */}
      <Acts
        key={at}
        acts={card ? [] : caption.acts}
        solved={!!caption.onward}
        fallback={task}
      >
        {finished && (
          <Button
            variant="accent"
            size="touch"
            className={act}
            onClick={onParts}
          >
            See the parts list
          </Button>
        )}
        {caption.onward && (
          <Button
            variant="accent"
            size="touch"
            // The same place on a phone whether or not there is a button
            // beside it: it must not move from under a finger.
            className={cn(
              act,
              "max-lg:ml-auto max-lg:max-w-[calc(50%-0.3125rem)] max-lg:min-w-max short:max-w-none",
            )}
            onClick={caption.onward}
          >
            {at + 1 < lab.steps.length
              ? `Next: ${lab.steps[at + 1].name}`
              : "Finish"}
          </Button>
        )}
      </Acts>
    </section>
  );
}

const TONES: Record<Said["tone"], ReactNode> = {
  plain: null,
  ok: (
    <CheckIcon
      aria-hidden
      className="mt-0.5 size-6 shrink-0 text-site-success"
    />
  ),
  bad: (
    <CrossCircledIcon
      aria-hidden
      className="mt-0.5 size-6 shrink-0 text-site-danger"
    />
  ),
};

function Part({ card: { does, detail, stripes, more } }: { card: Card }) {
  return (
    <>
      <p>{keepUnits(does)}</p>
      {detail && <p className="mt-1">{keepUnits(detail)}</p>}
      {stripes && (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {stripes.map(({ hex, name, says }, i) => (
            // eslint-disable-next-line react/no-array-index-key -- two stripes can be the same colour.
            <li key={i} className="flex items-center gap-1.5">
              <span
                aria-hidden
                className="h-4 w-2 rounded-xs border border-site-text-tertiary forced-color-adjust-none"
                style={{ background: hex }}
              />
              {name}
              <span className="font-medium text-site-text">{says}</span>
            </li>
          ))}
        </ul>
      )}
      {more && (
        <Button
          variant="underline"
          size="inline"
          className="text-sm"
          onClick={more.run}
        >
          {more.text}
        </Button>
      )}
    </>
  );
}

const act = "flex-1 whitespace-nowrap max-lg:px-2 lg:flex-none";

/**
 * The lesson's buttons. When the one in focus goes away, focus waits on
 * `fallback` and goes to the next button to appear, so the keyboard keeps its
 * place.
 */
function Acts({
  acts,
  solved,
  fallback,
  children,
}: {
  acts: Act[];
  solved: boolean;
  fallback: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const row = useRef<HTMLFieldSetElement>(null);
  const inside = useRef(false);
  const waiting = useRef(false);
  const doing = acts.length > 0;
  useLayoutEffect(() => {
    const now = document.activeElement;
    const button = row.current?.querySelector("button");
    if (inside.current && !row.current?.contains(now)) {
      inside.current = false;
      waiting.current = !doing;
      // With only "Next" left, the work is back in the scene.
      const next = doing ? button : fallback.current;
      next?.focus({ preventScroll: true });
    } else if (waiting.current && button) {
      waiting.current = false;
      if (now === fallback.current) button.focus({ preventScroll: true });
    }
  });
  return (
    <fieldset
      ref={row}
      aria-label="What to do"
      onFocus={() => {
        inside.current = true;
      }}
      onBlur={(e) => {
        // Moved on by the learner, not taken away.
        if (e.relatedTarget && e.target.isConnected) inside.current = false;
      }}
      // In reach even when the words need scrolling.
      className="sticky bottom-0 mt-auto flex min-w-0 flex-wrap gap-2.5 bg-site-bg empty:hidden lg:static lg:my-auto lg:justify-end lg:empty:block"
    >
      {acts.map(({ text, run, main }, i) => (
        <Button
          // eslint-disable-next-line react/no-array-index-key -- a button whose words change keeps the focus.
          key={i}
          // One thing stands out: "Next", once there is one.
          variant={main && !solved ? "accent" : "outline-strong"}
          size="touch"
          className={act}
          onClick={run}
        >
          {text}
        </Button>
      ))}
      {children}
    </fieldset>
  );
}
