"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { metaLabel, sectionLabel } from "./change-marks";
import { useCopydesk } from "./copydesk-context";

const CHANGE_SELECTOR = "[data-field-change], [data-section-change]";

function changedNodes(root: HTMLElement | null) {
  if (!root) return [];
  // A changed field inside an added section is one change, not two.
  return [...root.querySelectorAll<HTMLElement>(CHANGE_SELECTOR)].filter(
    (node) => !node.parentElement?.closest("[data-section-change]"),
  );
}

function focusChange(node: HTMLElement) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  node.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "center" });
  node.removeAttribute("data-copydesk-focus");
  // Restart the pulse when the same change is focused twice.
  void node.offsetWidth;
  node.setAttribute("data-copydesk-focus", "");
  window.setTimeout(() => node.removeAttribute("data-copydesk-focus"), 1300);
}

/** Sticky summary of the last edit, above the preview: step through each marked change, or clear the marks. */
export function ChangesBar() {
  const { marks, clearMarks, previewRef } = useCopydesk();
  const [count, setCount] = useState(0);
  const [index, setIndex] = useState(0);

  // Marks land before the refetched page renders, so recount as the preview changes and focus the first one once.
  useEffect(() => {
    const root = previewRef.current;
    if (!marks || !root) return;
    let focused = false;
    const recount = () => {
      const nodes = changedNodes(root);
      setCount(nodes.length);
      if (!focused && nodes[0]) {
        focused = true;
        setIndex(0);
        focusChange(nodes[0]);
      }
    };
    const frame = requestAnimationFrame(recount);
    const observer = new MutationObserver(recount);
    observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["data-field-change", "data-section-change"] });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [marks, previewRef]);

  if (!marks) return null;
  const notes = [
    ...marks.meta.map((field) => `${metaLabel(field)} updated`),
    ...marks.removed.map((registryId) => `${sectionLabel(registryId)} removed`),
  ];
  const total = count + notes.length;
  const step = (delta: number) => {
    const nodes = changedNodes(previewRef.current);
    if (!nodes.length) return;
    const next = (index + delta + nodes.length) % nodes.length;
    setCount(nodes.length);
    setIndex(next);
    focusChange(nodes[next]);
  };

  return (
    <div
      role="status"
      className="sticky top-0 z-20 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-general-border bg-background/95 px-3 py-2 shadow-xs backdrop-blur-sm animate-in fade-in-0 slide-in-from-top-1 motion-reduce:animate-none"
    >
      <span aria-hidden className="size-2 shrink-0 rounded-full bg-amber-400" />
      <p className="text-sm font-medium text-general-foreground">
        {total === 0 ? "No visible changes" : `${total} ${total === 1 ? "change" : "changes"} in this edit`}
      </p>
      {notes.length > 0 && (
        <p className="min-w-0 flex-1 truncate text-xs text-general-muted-foreground">{notes.join(" · ")}</p>
      )}
      <div className="ml-auto flex items-center gap-1">
        {count > 0 && (
          <>
            <span className="px-1 text-xs tabular-nums text-general-muted-foreground">{index + 1} of {count}</span>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Previous change" disabled={count < 2} onClick={() => step(-1)}>
              <ChevronUp aria-hidden className="size-4" />
            </Button>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Next change" disabled={count < 2} onClick={() => step(1)}>
              <ChevronDown aria-hidden className="size-4" />
            </Button>
          </>
        )}
        <Button type="button" variant="ghost" size="sm" onClick={clearMarks}>
          <X aria-hidden />
          Clear
        </Button>
      </div>
    </div>
  );
}
