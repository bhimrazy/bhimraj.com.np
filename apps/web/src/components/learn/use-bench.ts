"use client";

import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { Bench, Caption, Topic } from "./bench/bench";
import { useCourseProgress } from "./lesson-provider";
import { recordDone, recordVisit } from "./lesson-record";
import { nextPaint } from "./next-paint";
import { lab } from "./robotics";
import { readSound, writeSound } from "./sound-setting";

/** three.js and the scene: fetched when the bench opens, never before. */
export const loadBench = () => import("./bench/bench");

/** Asked first, so missing WebGL isn't reported as a failed download. */
function canDraw() {
  const gl = document.createElement("canvas").getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return !!gl;
}

type Status = "loading" | "ready" | "failed" | "unsupported";

export function useBench({
  first,
  bench,
  task,
}: {
  first: number;
  bench: RefObject<Bench | null>;
  /** The line that says what to do. It takes the focus of a control that goes away. */
  task: RefObject<HTMLElement | null>;
}) {
  const { report } = useCourseProgress();
  const scene = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const lines = useRef<SVGSVGElement>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [turned, setTurned] = useState(false);
  const [sound, setSound] = useState(readSound);
  const [attempt, setAttempt] = useState(0);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [caption, setCaption] = useState<Caption>({
    step: first,
    now: "",
    said: null,
    acts: [],
    onward: null,
    finished: false,
  });

  const { step } = caption;
  useEffect(() => {
    const { id, name } = lab.steps[step];
    recordVisit(lab.id, id);
    history.replaceState(null, "", `#${id}`);
    const { title } = document;
    document.title = `${name} · ${title}`;
    return () => {
      document.title = title;
    };
  }, [step]);
  const start = useEffectEvent(() => bench.current?.go(step));

  // `cacheComponents` keeps a page that was left mounted, so the graphics
  // context has to go in a layout effect, which is cleaned up when it hides.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new `attempt` starts it again.
  useLayoutEffect(() => {
    let live = true;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const open = async () => {
      setStatus("loading");
      if (!canDraw()) return setStatus("unsupported");
      // The dialog appears first; setting up holds the main thread.
      const [{ createBench }] = await Promise.all([loadBench(), nextPaint()]);
      if (!live || !scene.current || !labels.current || !lines.current) return;
      bench.current = createBench({
        scene: scene.current,
        labels: labels.current,
        lines: lines.current,
        calm,
        sound: readSound(),
        onCaption: setCaption,
        onView: setTurned,
        onReady: () => setStatus("ready"),
        onTopic: setTopic,
        onFocusLost: () => task.current?.focus({ preventScroll: true }),
        onDone: (n) => {
          recordDone(lab.id, lab.steps[n].id, true).catch(report);
        },
      });
      await start();
    };
    open().catch((error) => {
      console.error(error);
      if (live) setStatus("failed");
    });
    return () => {
      live = false;
      bench.current?.destroy();
      bench.current = null;
    };
  }, [attempt, bench, report, task]);

  return {
    scene,
    labels,
    lines,
    status,
    turned,
    sound,
    caption,
    topic,
    closeTopic: () => setTopic(null),
    go: (n: number) => bench.current?.go(n),
    reset: () => bench.current?.reset(),
    toggleSound() {
      setSound(!sound);
      writeSound(!sound);
      bench.current?.sound(!sound);
    },
    retry: () => setAttempt((n) => n + 1),
  };
}
