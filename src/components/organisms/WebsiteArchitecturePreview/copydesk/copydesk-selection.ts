import type { PageSelectionRange } from "@/components/massic-agent/types";

export interface CapturedSelection {
  ranges: PageSelectionRange[];
  /** The selected text, for the chip above the composer. */
  excerpt: string;
}

/**
 * Maps a browser selection on the tagged preview to copydesk ranges: one per `instance_id` and field path,
 * with the selected text and up to 32 characters either side. Offsets are measured in the field's `textContent`,
 * which is also what the pinned highlight is painted against.
 */
export class CopydeskSelection {
  static readonly CONTEXT = 32;
  private static readonly HIGHLIGHT = "copydesk-selection";

  static capture(root: HTMLElement): CapturedSelection | null {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
    const range = selection.getRangeAt(0);
    if (!root.contains(range.commonAncestorContainer)) return null;
    const ranges: PageSelectionRange[] = [];
    const seen = new Set<string>();
    for (const field of root.querySelectorAll<HTMLElement>("[data-field-path]")) {
      if (!range.intersectsNode(field)) continue;
      const instanceId = field.closest<HTMLElement>("[data-instance-id]")?.dataset.instanceId;
      const path = field.dataset.fieldPath;
      if (!instanceId || !path) continue;
      const key = `${instanceId}\0${path}`;
      if (seen.has(key)) continue;
      const quoted = this.quote(field, range);
      if (!quoted) continue;
      seen.add(key);
      ranges.push({ instance_id: instanceId, path, ...quoted });
    }
    if (!ranges.length) return null;
    const excerpt = ranges.map((item) => item.exact).join(" … ");
    return { ranges, excerpt };
  }

  /** Repaints the pinned selection with the CSS Custom Highlight API; a no-op where the API is missing. */
  static paint(root: HTMLElement, ranges: PageSelectionRange[]) {
    if (!this.supported()) return;
    this.installStyle();
    const painted: Range[] = [];
    for (const item of ranges) {
      const section = root.querySelector<HTMLElement>(`[data-instance-id="${CSS.escape(item.instance_id)}"]`);
      const field = section?.querySelector<HTMLElement>(`[data-field-path="${CSS.escape(item.path)}"]`);
      const found = field ? this.locate(field, item) : null;
      if (found) painted.push(found);
    }
    if (painted.length) CSS.highlights.set(this.HIGHLIGHT, new Highlight(...painted));
    else CSS.highlights.delete(this.HIGHLIGHT);
  }

  static clearPaint() {
    if (this.supported()) CSS.highlights.delete(this.HIGHLIGHT);
  }

  // The app's CSS pipeline rejects `::highlight()`, so the rule is added at runtime.
  private static installStyle() {
    if (document.querySelector("style[data-copydesk-highlight]")) return;
    const style = document.createElement("style");
    style.dataset.copydeskHighlight = "";
    style.textContent = `::highlight(${this.HIGHLIGHT}) { background-color: var(--color-amber-200, #fde68a); color: inherit; }`;
    document.head.appendChild(style);
  }

  private static supported() {
    return typeof Highlight !== "undefined" && typeof CSS !== "undefined" && Boolean(CSS.highlights);
  }

  private static quote(field: HTMLElement, range: Range) {
    const full = field.textContent ?? "";
    const clamped = document.createRange();
    clamped.selectNodeContents(field);
    if (range.compareBoundaryPoints(Range.START_TO_START, clamped) > 0) clamped.setStart(range.startContainer, range.startOffset);
    if (range.compareBoundaryPoints(Range.END_TO_END, clamped) < 0) clamped.setEnd(range.endContainer, range.endOffset);
    const before = document.createRange();
    before.selectNodeContents(field);
    before.setEnd(clamped.startContainer, clamped.startOffset);
    const raw = clamped.toString();
    const exact = raw.trim();
    if (!exact) return null;
    const from = before.toString().length + (raw.length - raw.trimStart().length);
    return {
      exact,
      prefix: full.slice(Math.max(0, from - this.CONTEXT), from),
      suffix: full.slice(from + exact.length, from + exact.length + this.CONTEXT),
    };
  }

  private static locate(field: HTMLElement, item: PageSelectionRange): Range | null {
    const full = field.textContent ?? "";
    let at = full.indexOf(item.exact);
    while (at >= 0 && !full.slice(0, at).endsWith(item.prefix)) at = full.indexOf(item.exact, at + 1);
    if (at < 0) at = full.indexOf(item.exact);
    if (at < 0) return null;
    const start = this.point(field, at);
    const end = this.point(field, at + item.exact.length);
    if (!start || !end) return null;
    const range = document.createRange();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset);
    return range;
  }

  private static point(field: HTMLElement, offset: number): { node: Text; offset: number } | null {
    const walker = document.createTreeWalker(field, NodeFilter.SHOW_TEXT);
    let seen = 0;
    let last: Text | null = null;
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
      const length = node.data.length;
      if (offset <= seen + length) return { node, offset: offset - seen };
      seen += length;
      last = node;
    }
    return last ? { node: last, offset: last.data.length } : null;
  }
}
