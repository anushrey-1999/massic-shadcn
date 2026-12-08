"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { PageSelection, PageVersion } from "@/components/massic-agent/types";
import { architectureEditError, useRestoreArchitectureVersion } from "@/hooks/use-website-architecture-content";
import type { ArchitectureFieldTags } from "../architecture-section-fields";
import { changeMarks, type PageChangeMarks } from "./change-marks";
import { CopydeskSelection, type CapturedSelection } from "./copydesk-selection";
import { useCopydeskChat } from "./use-copydesk-chat";

export interface CopydeskPage {
  pageVersion?: number;
  /** Why the page can't be edited right now, in the server's wording; null when it can. */
  blockedReason: string | null;
}

export interface CopydeskPin {
  selection: PageSelection;
  excerpt: string;
}

interface CopydeskValue {
  businessId: string;
  pageId: string;
  open: boolean;
  openPanel: (captured?: CapturedSelection) => void;
  closePanel: () => void;
  page: CopydeskPage | null;
  reportPage: (page: CopydeskPage | null) => void;
  pin: CopydeskPin | null;
  clearPin: () => void;
  notice: string | null;
  focusTick: number;
  marks: PageChangeMarks | null;
  clearMarks: () => void;
  showVersion: (version: PageVersion) => void;
  fieldTags: ArchitectureFieldTags;
  previewRef: React.RefObject<HTMLElement | null>;
  chat: ReturnType<typeof useCopydeskChat>;
  send: () => void;
  undo: (version: number) => void;
  undoing: boolean;
}

const CopydeskContext = createContext<CopydeskValue | null>(null);

export function useCopydesk() {
  const value = useContext(CopydeskContext);
  if (!value) throw new Error("useCopydesk must be used inside CopydeskProvider.");
  return value;
}

/** Copydesk state for one page preview: the side chat, the pinned selection, and the last edit's change marks. */
export function CopydeskProvider({ businessId, pageId, children }: { businessId: string; pageId: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<CopydeskPage | null>(null);
  const [pin, setPin] = useState<CopydeskPin | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const [marks, setMarks] = useState<PageChangeMarks | null>(null);
  const previewRef = useRef<HTMLElement | null>(null);
  const pinRef = useRef(pin);
  pinRef.current = pin;

  const applyVersion = useCallback((version: PageVersion | undefined) => {
    setMarks(version && Array.isArray(version.ops) ? changeMarks(version) : null);
  }, []);

  const chat = useCopydeskChat({
    businessId,
    pageId,
    selection: () => pinRef.current?.selection ?? null,
    onVersion: applyVersion,
  });
  const restore = useRestoreArchitectureVersion(businessId, pageId);

  const clearPin = useCallback(() => setPin(null), []);
  const reportPage = useCallback((next: CopydeskPage | null) => {
    setPage((previous) =>
      previous?.pageVersion === next?.pageVersion && previous?.blockedReason === next?.blockedReason ? previous : next);
  }, []);

  const openPanel = useCallback((captured?: CapturedSelection) => {
    setOpen(true);
    setNotice(null);
    if (captured && page?.pageVersion !== undefined) {
      setPin({ selection: { page_version: page.pageVersion, ranges: captured.ranges }, excerpt: captured.excerpt });
      window.getSelection()?.removeAllRanges();
    }
    setFocusTick((tick) => tick + 1);
  }, [page?.pageVersion]);

  // A selection names text on one version; once the page moves on it no longer applies.
  useEffect(() => {
    if (!pin || page?.pageVersion === undefined || page.pageVersion === pin.selection.page_version) return;
    setPin(null);
    setNotice("The page changed. Select the text again.");
  }, [page?.pageVersion, pin]);

  useEffect(() => {
    const root = previewRef.current;
    if (!pin || !root) {
      CopydeskSelection.clearPaint();
      return;
    }
    // Highlight ranges are bound to text nodes; repaint whenever React replaces them.
    let frame = 0;
    const repaint = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => CopydeskSelection.paint(root, pin.selection.ranges));
    };
    CopydeskSelection.paint(root, pin.selection.ranges);
    const observer = new MutationObserver(repaint);
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      CopydeskSelection.clearPaint();
    };
  }, [pin]);

  const send = useCallback(() => {
    if (!chat.draft.input.trim() || chat.runningKey) return;
    setNotice(null);
    void chat.send();
    // The selection travels with this turn only; the request was built synchronously above.
    setPin(null);
  }, [chat]);

  const undo = useCallback((version: number) => {
    if (restore.isPending) return;
    restore.mutate(version, {
      onSuccess: (result) => {
        if (!result.created) {
          toast.info("That version is already the page.");
          return;
        }
        applyVersion(result.version);
        toast.success("Edit undone");
      },
      onError: (error) => toast.error(architectureEditError(error, "Couldn’t undo this edit. Try again.")),
    });
  }, [applyVersion, restore]);

  const editable = Boolean(page && page.pageVersion !== undefined && !page.blockedReason);
  const fieldTags = useMemo<ArchitectureFieldTags>(() => ({
    enabled: editable,
    marked: marks?.marked ?? new Map(),
    sections: marks?.sections ?? new Map(),
  }), [editable, marks]);

  const value: CopydeskValue = {
    businessId,
    pageId,
    open,
    openPanel,
    closePanel: () => {
      setOpen(false);
      clearPin();
    },
    page,
    reportPage,
    pin,
    clearPin,
    notice,
    focusTick,
    marks,
    clearMarks: () => setMarks(null),
    showVersion: applyVersion,
    fieldTags,
    previewRef,
    chat,
    send,
    undo,
    undoing: restore.isPending,
  };
  return <CopydeskContext.Provider value={value}>{children}</CopydeskContext.Provider>;
}
