"use client";

import { ArrowRightIcon } from "@radix-ui/react-icons";
import Image from "next/image";
import { surface } from "@/components/surface";
import { Button } from "@/components/ui/button";
import poster from "./lab-poster.webp";
import { useLabProgress } from "./lab-progress";
import { lab } from "./robotics";
import { useLabDialog } from "./use-lab-dialog";

const IDS = lab.steps.map((s) => s.id);

export function LabLauncher() {
  const lesson = useLabDialog();
  const { opened } = lesson;
  const { done, next, action, line } = useLabProgress(IDS, lab.minutes);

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
          {lesson.status === "opening" ? "Opening…" : action}
          <ArrowRightIcon aria-hidden />
        </Button>
        {lesson.status === "failed" ? (
          <p role="alert" className="text-sm text-pretty text-site-danger">
            The lab didn't load. Check your connection and try again.
          </p>
        ) : (
          <p className="font-mono text-xs text-site-text-secondary">{line}</p>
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
