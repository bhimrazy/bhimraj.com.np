"use client";

import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { focusRing } from "@/components/surface";
import { cn } from "@/lib/utils";
import type { EditorHandle } from "./codemirror";

type CodeMirrorModule = typeof import("./codemirror");

// One chunk per page, however many blocks.
let chunk: Promise<CodeMirrorModule> | null = null;
const loadCodeMirror = () => {
  chunk ??= import("./codemirror");
  return chunk;
};

/**
 * Shows the server-rendered Shiki block, then swaps in CodeMirror when the
 * block comes near the viewport, is focused or is pressed. Both share the
 * metrics in `.lesson-code`, so nothing moves; focus and a pressed position
 * carry over into the editor.
 */
export function CodeEditor({
  staticCode,
  initialCode,
  label,
  describedBy,
  readOnly = false,
  load = false,
  marked,
  onReady,
  onChange,
  onRun,
  onFocusChange,
  className,
}: {
  /** Shiki's `<code>` for the starter, rendered on the server. */
  staticCode: ReactNode;
  /** Read once, when the editor is created. */
  initialCode: () => string;
  label: string;
  describedBy?: string;
  readOnly?: boolean;
  /** Load now, e.g. to show a restored draft. */
  load?: boolean;
  /** 1-based lines to mark. */
  marked?: number[];
  onReady?: (editor: EditorHandle | null) => void;
  onChange?: (code: string) => void;
  onRun?: () => void;
  onFocusChange?: (focused: boolean) => void;
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const staticPre = useRef<HTMLPreElement>(null);
  const pressed = useRef<{ x: number; y: number } | null>(null);
  const [wanted, setWanted] = useState(load);
  const [ready, setReady] = useState(false);
  const handle = useRef<EditorHandle | null>(null);

  // Latest callbacks, without re-creating the editor.
  const callbacks = useRef({ onChange, onRun, onFocusChange, onReady });
  useLayoutEffect(() => {
    callbacks.current = { onChange, onRun, onFocusChange, onReady };
  });

  useEffect(() => {
    if (load) setWanted(true);
  }, [load]);

  useEffect(() => {
    const el = root.current;
    if (!el || wanted) return;
    // About one viewport early, so it's ready before it's seen.
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setWanted(true);
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [wanted]);

  useEffect(() => {
    if (ready && marked) handle.current?.mark(marked);
  }, [ready, marked]);

  // Created once; later prop changes reach it through `callbacks`.
  useEffect(() => {
    if (!wanted) return;
    let editor: EditorHandle | null = null;
    let live = true;
    loadCodeMirror().then(({ createEditor }) => {
      if (!live || !host.current) return;
      const hadFocus = document.activeElement === staticPre.current;
      editor = createEditor({
        parent: host.current,
        doc: initialCode(),
        label,
        describedBy,
        readOnly,
        onChange: (code) => callbacks.current.onChange?.(code),
        onRun: () => callbacks.current.onRun?.(),
      });
      handle.current = editor;
      const view = editor.view;
      view.contentDOM.addEventListener("focus", () =>
        callbacks.current.onFocusChange?.(true),
      );
      view.contentDOM.addEventListener("blur", () =>
        callbacks.current.onFocusChange?.(false),
      );
      // Same frame as the editor's first paint: no flash, no shift.
      flushSync(() => setReady(true));
      const at = pressed.current;
      if (at) {
        const pos = view.posAtCoords(at);
        if (pos !== null) view.dispatch({ selection: { anchor: pos } });
      }
      if (hadFocus || at) view.focus();
      callbacks.current.onReady?.(editor);
    });
    return () => {
      live = false;
      callbacks.current.onReady?.(null);
      handle.current = null;
      editor?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-creating the editor would drop the learner's undo history and focus.
  }, [wanted]);

  return (
    <div ref={root} className={cn("lesson-code relative", className)}>
      {!ready && (
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- keyboard users arrive through onFocus.
        <pre
          ref={staticPre}
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focusing the block loads the editor and moves focus into it.
          tabIndex={0}
          className={cn(
            "shiki lesson-code-static",
            focusRing,
            "focus-visible:-outline-offset-2",
          )}
          onFocus={() => setWanted(true)}
          // A click, not pointerdown: a touch that starts a scroll isn't a press.
          onClick={(e) => {
            if (readOnly) return;
            pressed.current = { x: e.clientX, y: e.clientY };
            setWanted(true);
          }}
        >
          {staticCode}
        </pre>
      )}
      <div ref={host} />
    </div>
  );
}
