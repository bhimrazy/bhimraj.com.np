"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { PlayButton } from "@/components/mdx/controls";
import { usePlayback } from "@/components/mdx/hooks";
import { cn } from "@/lib/utils";
import lap from "./lab-preview-lap.json";
import robot from "./lab-preview-robot.webp";
import track from "./lab-preview-track.webp";

/** The lab's own simulation, on a shorter track that fills a wide card: across and down in % of the robot's picture, then degrees. */
const LAP = lap.map(([x, y, turn]) => ({
  transform: `translate(${x}%, ${y}%) rotate(${turn}deg)`,
}));
/** Slower than the simulated 7 seconds, so it doesn't pull the eye from the text. */
const LAP_MS = 10_000;

/** The finished robot driving its track, seen from above. */
export function LabPreview({
  href,
  className,
}: {
  href: string;
  className?: string;
}) {
  const bot = useRef<HTMLDivElement>(null);
  const drive = useRef<Animation>(null);
  const { playing, toggle, running } = usePlayback(bot);

  useEffect(() => {
    if (running) {
      drive.current ??=
        bot.current?.animate(LAP, {
          duration: LAP_MS,
          iterations: Number.POSITIVE_INFINITY,
        }) ?? null;
      drive.current?.play();
    } else {
      drive.current?.pause();
    }
  }, [running]);

  return (
    <div className={cn("relative overflow-hidden", className)}>
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2">
        <Image src={track} alt="" className="w-full" />
        <div className="absolute inset-0 grid place-items-center">
          <div ref={bot} className="w-[19%]" style={LAP[0]}>
            <Image src={robot} alt="" className="w-full" />
          </div>
        </div>
      </div>
      {/* The title beside it is the same link; one is enough for a keyboard. */}
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden
        className="absolute inset-0"
      />
      <div className="absolute bottom-3 left-3 rounded-md bg-site-card">
        <PlayButton playing={playing} onToggle={toggle} label="preview" />
      </div>
    </div>
  );
}
