"use client";

import { ArrowRightIcon } from "@radix-ui/react-icons";
import Image from "next/image";
import { problemMessage } from "@/components/resources/learning-db";
import { surface } from "@/components/surface";
import { Button } from "@/components/ui/button";
import poster from "./lab-poster.webp";
import { useCourseProgress } from "./lesson-provider";
import { lessonState } from "./progress";
import { lab } from "./robotics";
import { useLabDialog } from "./use-lab-dialog";

export function LabLauncher() {
  const { status, items } = useCourseProgress();
  const lesson = useLabDialog();
  const { opened } = lesson;
  const done = lab.steps.map((s) => lessonState(items, s.id) === "done");
  const count = done.filter(Boolean).length;
  const next = done.indexOf(false);
  const action = () => {
    if (lesson.status === "opening") return "Opening…";
    if (count === 0) return "Start lesson 1";
    if (next < 0) return "Start again";
    return `Continue: Lesson ${next + 1}`;
  };
  const progress =
    status !== "loading" && status !== "ready"
      ? problemMessage(status, "This browser isn't saving progress.")
      : count > 0
        ? `${count} of ${done.length} lessons done`
        : `Free · ${done.length} lessons · about ${lab.minutes} minutes`;

  return (
    <div className={surface}>
      <Image
        src={poster}
        alt="The finished robot on a sheet of white paper, over a line of black tape: two yellow gear motors, a battery, a red motor driver board, a microcontroller board and a bar of infrared sensors."
        loading="eager"
        fetchPriority="high"
        className="aspect-4/3 w-full object-cover sm:aspect-video"
      />
      <div className="flex flex-col gap-3 border-t border-site-border p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5 dark:border-white/8">
        <Button
          variant="accent"
          onClick={() => lesson.open(Math.max(0, next))}
          // Stretched over the card, so the picture opens it too.
          className="h-12 cursor-pointer px-6 text-base after:absolute after:inset-0"
        >
          {action()}
          <ArrowRightIcon aria-hidden />
        </Button>
        {lesson.status === "failed" ? (
          <p role="alert" className="text-sm text-pretty text-site-danger">
            The lab didn't load. Check your connection and try again.
          </p>
        ) : (
          <p className="font-mono text-xs text-site-text-secondary">
            {progress}
          </p>
        )}
      </div>
      {opened && (
        <opened.Dialog
          key={opened.step}
          open
          first={opened.step}
          done={done}
          onClose={lesson.close}
          onParts={() => lesson.closeAt("parts")}
        />
      )}
    </div>
  );
}
