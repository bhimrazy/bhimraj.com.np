"use client";

import { type PointerEvent, useLayoutEffect, useRef, useState } from "react";

/**
 * Drag a list's rows by a handle. `onMove(id, by)` moves a row one place;
 * the pointer has to pass the middle of the next row first. Rows carry
 * `data-row`, their move buttons `data-move`.
 */
export function useReorder<T extends string>(
  order: T[],
  onMove: (id: T, by: -1 | 1) => void,
) {
  const list = useRef<HTMLOListElement>(null);
  const [dragging, setDragging] = useState<T | null>(null);
  const move = useRef(onMove);
  const focus = useRef<string | null>(null);
  useLayoutEffect(() => {
    move.current = onMove;
    // Moving a row in the DOM drops focus from the button just pressed.
    if (!focus.current) return;
    list.current?.querySelector<HTMLElement>(focus.current)?.focus();
    focus.current = null;
  });

  const grab = (id: T) => (e: PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    setDragging(id);
    // On the window, because the handle itself moves while it's dragged.
    const drag = (ev: globalThis.PointerEvent) => {
      const rows = [
        ...(list.current?.querySelectorAll<HTMLElement>("[data-row]") ?? []),
      ];
      const at = rows.findIndex((r) => r.dataset.row === id);
      const middle = (row: HTMLElement) => {
        const box = row.getBoundingClientRect();
        return box.top + box.height / 2;
      };
      if (at > 0 && ev.clientY < middle(rows[at - 1])) move.current(id, -1);
      else if (at < rows.length - 1 && ev.clientY > middle(rows[at + 1]))
        move.current(id, 1);
    };
    const drop = () => {
      setDragging(null);
      window.removeEventListener("pointermove", drag);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", drop);
    };
    window.addEventListener("pointermove", drag);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", drop);
  };

  const press = (id: T, by: -1 | 1) => () => {
    const at = order.indexOf(id) + by;
    if (at < 0 || at >= order.length) return;
    focus.current = `[data-move="${id}${by}"]`;
    onMove(id, by);
  };

  return { list, dragging, grab, press };
}
