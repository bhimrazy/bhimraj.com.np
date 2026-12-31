"use client";

import { useEffect, useId, useRef, useState } from "react";
import { focusRing } from "@/components/surface";
import { Button } from "@/components/ui/button";
import { capture } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { useLesson } from "./lesson-provider";
import { isRated, type RatingQuestion, RATINGS, rememberRated } from "./rating";

/** Plain <a>: next/link would swallow the chat click. */
function ChatLink({
  topic,
  from,
  children,
}: {
  topic: string;
  /** Their answer, e.g. "lesson:yes", so the chat continues from it. */
  from?: string;
  children: string;
}) {
  return (
    <a
      href="/#contact"
      data-open-chat={topic}
      data-chat-from={from}
      className={cn(
        "rounded-sm underline underline-offset-4 hover:text-site-text",
        focusRing,
      )}
    >
      {children}
    </a>
  );
}

/**
 * Asks for one tap, then offers the chat for the details. Always has a chat
 * link: on phones it is the only way in, since the launcher is hidden on
 * lessons.
 */
export function LessonRating({ question }: { question: RatingQuestion }) {
  const { course, lesson } = useLesson();
  const { text, topic, choices } = RATINGS[question];
  const [answer, setAnswer] = useState<(typeof choices)[number] | null>(null);
  const [before, setBefore] = useState(false);
  const replyRef = useRef<HTMLParagraphElement>(null);
  const textId = useId();

  useEffect(() => setBefore(isRated(course, lesson)), [course, lesson]);
  // The buttons are gone, so focus follows to what replaced them.
  useEffect(() => {
    if (answer) replyRef.current?.focus();
  }, [answer]);

  const row =
    "mt-4 flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2 text-sm text-site-text-secondary";

  if (answer) {
    return (
      <p
        ref={replyRef}
        tabIndex={-1}
        className={cn(row, "gap-x-1.5 outline-none")}
      >
        {answer.reply}{" "}
        <ChatLink topic={topic} from={`${question}:${answer.value}`}>
          Tell me
        </ChatLink>
      </p>
    );
  }
  if (before) {
    return (
      <p className={cn(row, "gap-x-1.5")}>
        Something unclear or broken?{" "}
        <ChatLink topic="This lesson">Tell me about it</ChatLink>
      </p>
    );
  }
  return (
    <fieldset aria-labelledby={textId} className={cn(row, "min-w-0")}>
      <p id={textId}>{text}</p>
      <div className="flex gap-2">
        {choices.map((choice) => (
          <Button
            key={choice.value}
            type="button"
            variant="outline-strong"
            size="touch-xs"
            onClick={() => {
              capture("course_rated", {
                course,
                lesson,
                question,
                answer: choice.value,
              });
              rememberRated(course, lesson);
              setAnswer(choice);
            }}
          >
            {choice.label}
          </Button>
        ))}
      </div>
      <span className="text-site-text-tertiary sm:ml-auto">
        <ChatLink topic="This lesson">Report a problem</ChatLink>
      </span>
    </fieldset>
  );
}
