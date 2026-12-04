"use client";

import { Sparkles } from "lucide-react";
import { createPortal } from "react-dom";
import type { RefineFloater } from "./use-copydesk-selection";

const WIDTH = 92;

export function RefineButton({ floater, onRefine }: { floater: RefineFloater; onRefine: () => void }) {
  const left = Math.max(8, Math.min(floater.x - WIDTH / 2, window.innerWidth - WIDTH - 8));
  const top = Math.min(floater.y, window.innerHeight - 44);
  return createPortal(
    <button
      type="button"
      data-copydesk-refine=""
      // Keeps the browser selection alive until the click is handled.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onRefine}
      style={{ left, top, width: WIDTH }}
      className="fixed z-50 inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-general-foreground px-3 text-sm font-medium text-background shadow-xs transition-[background-color,transform] duration-150 ease-out animate-in fade-in-0 zoom-in-95 hover:bg-general-secondary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98] motion-reduce:animate-none motion-reduce:transition-none"
    >
      <Sparkles aria-hidden className="size-3.5" />
      Refine
    </button>,
    document.body,
  );
}
