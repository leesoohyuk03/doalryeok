"use client";

import { useRef } from "react";

/**
 * Shared mouse+touch rectangular range-select logic for grid-style
 * selectors (the time grid, the date picker) — like dragging a range in
 * a spreadsheet: the whole rectangle between the start cell and the
 * current cell is selected/deselected together, not just the cells the
 * pointer physically passed over. Touch devices don't fire mouseenter on
 * elements under a moving finger, so touchmove is resolved manually via
 * elementFromPoint against each cell's data-key attribute.
 */
export function useDragSelect<T extends string>(
  selected: Set<T>,
  getRectKeys: (from: T, to: T) => T[],
  setSelected: (updater: (prev: Set<T>) => Set<T>) => void
) {
  const draggingRef = useRef(false);
  const startKeyRef = useRef<T | null>(null);
  const originalRef = useRef<Set<T>>(new Set());
  const modeRef = useRef<"add" | "remove">("add");

  function applyRect(toKey: T) {
    const fromKey = startKeyRef.current;
    if (!fromKey) return;
    const rectKeys = getRectKeys(fromKey, toKey);
    const mode = modeRef.current;
    setSelected(() => {
      const next = new Set(originalRef.current);
      for (const k of rectKeys) {
        if (mode === "add") next.add(k);
        else next.delete(k);
      }
      return next;
    });
  }

  function start(key: T) {
    draggingRef.current = true;
    startKeyRef.current = key;
    originalRef.current = new Set(selected);
    modeRef.current = selected.has(key) ? "remove" : "add";
    applyRect(key);
  }

  function enter(key: T) {
    if (!draggingRef.current) return;
    applyRect(key);
  }

  function stop() {
    draggingRef.current = false;
    startKeyRef.current = null;
  }

  function onTouchMove(e: React.TouchEvent) {
    if (!draggingRef.current) return;
    const touch = e.touches[0];
    if (!touch) return;
    const el = document.elementFromPoint(touch.clientX, touch.clientY) as HTMLElement | null;
    const key = el?.closest<HTMLElement>("[data-key]")?.dataset.key as T | undefined;
    if (key) enter(key);
  }

  return { start, enter, stop, onTouchMove };
}
