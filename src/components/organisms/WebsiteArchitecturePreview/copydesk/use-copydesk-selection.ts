"use client";

import { useEffect, useState, type RefObject } from "react";
import { CopydeskSelection, type CapturedSelection } from "./copydesk-selection";

export interface RefineFloater {
  x: number;
  y: number;
  captured: CapturedSelection;
}

const SELECTION_KEYS = new Set(["Shift", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"]);

/** Tracks text selected inside `root` and where the floating Refine button sits under it. */
export function useCopydeskSelection(root: RefObject<HTMLElement | null>, enabled: boolean) {
  const [floater, setFloater] = useState<RefineFloater | null>(null);

  useEffect(() => {
    if (!enabled) {
      setFloater(null);
      return;
    }
    let frame = 0;
    const capture = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const element = root.current;
        const captured = element ? CopydeskSelection.capture(element) : null;
        const range = captured ? window.getSelection()?.getRangeAt(0) : null;
        if (!captured || !range) {
          setFloater(null);
          return;
        }
        const rects = range.getClientRects();
        const last = rects[rects.length - 1] ?? range.getBoundingClientRect();
        setFloater({ x: last.right, y: last.bottom + 8, captured });
      });
    };
    // Refine and image controls are buttons over the page; a click on them is not a text selection.
    const fromControl = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest("[data-copydesk-refine], [data-architecture-image]"));
    const onMouseUp = (event: MouseEvent) => {
      if (!fromControl(event.target)) capture();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (SELECTION_KEYS.has(event.key)) capture();
    };
    const onSelectionChange = () => {
      if (window.getSelection()?.isCollapsed) setFloater(null);
    };
    // The button is fixed to the viewport; a scroll moves the text away from it.
    const onScroll = () => setFloater(null);
    document.addEventListener("mouseup", onMouseUp);
    document.addEventListener("keyup", onKeyUp);
    document.addEventListener("selectionchange", onSelectionChange);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("selectionchange", onSelectionChange);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [enabled, root]);

  return { floater, dismiss: () => setFloater(null) };
}
