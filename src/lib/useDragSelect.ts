"use client";

import { useRef } from "react";

/**
 * Shared mouse+touch drag-to-toggle logic for grid-style selectors
 * (the time grid, the date picker). Touch devices don't fire mouseenter
 * on elements under a moving finger, so touchmove is resolved manually
 * via elementFromPoint against each cell's data-key attribute.
 */
export function useDragSelect(
  isSelected: (key: string) => boolean,
  toggle: (key: string, mode: "add" | "remove") => void
) {
  const draggingRef = useRef(false);
  const modeRef = useRef<"add" | "remove">("add");

  function start(key: string) {
    draggingRef.current = true;
    const mode: "add" | "remove" = isSelected(key) ? "remove" : "add";
    modeRef.current = mode;
    toggle(key, mode);
  }

  function enter(key: string) {
    if (!draggingRef.current) return;
    toggle(key, modeRef.current);
  }

  function stop() {
    draggingRef.current = false;
  }

  function onTouchMove(e: React.TouchEvent) {
    if (!draggingRef.current) return;
    const touch = e.touches[0];
    if (!touch) return;
    const el = document.elementFromPoint(touch.clientX, touch.clientY) as HTMLElement | null;
    const key = el?.closest<HTMLElement>("[data-key]")?.dataset.key;
    if (key) enter(key);
  }

  return { start, enter, stop, onTouchMove };
}
