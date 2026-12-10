"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  architectureEditError,
  architectureEditErrorIndex,
  isArchitectureEditConflict,
  useSaveArchitectureEdits,
  type ArchitecturePageEditOp,
} from "@/hooks/use-website-architecture-content";
import {
  buildArchitectureImageIndex,
  imageSlotKey,
  type ArchitectureImageIndex,
  type ArchitectureImageSlot,
} from "@/lib/website-architecture-images";
import type { ArchitectureContentArtifact } from "@/types/website-architecture-content-types";
import { useCopydesk } from "../copydesk/copydesk-context";
import { ImageEditDialog, type ImageEditMode } from "./image-edit-dialog";

/** An image change chosen for a slot (add/replace or removal) but not stored on the page yet. */
export type ImageDraft =
  | { kind?: "set"; slot: ArchitectureImageSlot; url: string; alt: string; error?: string }
  | { kind: "remove"; slot: ArchitectureImageSlot; error?: string };

interface ImageEditTarget {
  slot: ArchitectureImageSlot;
  mode: ImageEditMode;
}

interface ArchitectureImagesValue {
  businessId: string;
  pageId: string;
  /** False while a request runs or before the page has a saved version. */
  enabled: boolean;
  blockedReason: string | null;
  index: ArchitectureImageIndex;
  drafts: ReadonlyMap<string, ImageDraft>;
  setDraft: (draft: ImageDraft) => void;
  clearDraft: (key: string) => void;
  /** `save` stores the image now; `stage` keeps it as a draft for a batch save. */
  open: (slot: ArchitectureImageSlot, mode?: ImageEditMode) => void;
  save: (keys: readonly string[]) => Promise<boolean>;
  saving: boolean;
}

const ArchitectureImagesContext = createContext<ArchitectureImagesValue | null>(null);

/** Null outside the live preview, where images are read-only. */
export function useArchitectureImages() {
  return useContext(ArchitectureImagesContext);
}

const NOT_EDITABLE = "This page can’t be edited right now.";

export function ArchitectureImagesProvider({
  businessId, pageId, artifact, enabled, blockedReason, children,
}: {
  businessId: string;
  pageId: string;
  artifact: ArchitectureContentArtifact;
  enabled: boolean;
  blockedReason: string | null;
  children: ReactNode;
}) {
  const { showVersion } = useCopydesk();
  const mutation = useSaveArchitectureEdits(businessId, pageId);
  const [drafts, setDrafts] = useState<ReadonlyMap<string, ImageDraft>>(new Map());
  const [target, setTarget] = useState<ImageEditTarget | null>(null);
  const draftsRef = useRef(drafts);
  draftsRef.current = drafts;
  const saveLock = useRef(false);
  const sections = artifact.assembly?.sections;
  const index = useMemo(() => buildArchitectureImageIndex(Array.isArray(sections) ? sections : []), [sections]);
  const pageVersion = artifact.page_version;
  const initiatedAt = artifact.initiated_at;
  const canEdit = enabled && pageVersion !== undefined && Boolean(initiatedAt);

  // A refetched page can drop sections; their drafts no longer point anywhere.
  useEffect(() => {
    const live = new Set(Array.isArray(sections) ? sections.map((section) => section.instance_id) : []);
    setDrafts((current) => {
      const kept = [...current].filter(([, draft]) => live.has(draft.slot.instanceId));
      return kept.length === current.size ? current : new Map(kept);
    });
  }, [sections]);

  const setDraft = useCallback((draft: ImageDraft) => {
    setDrafts((current) => new Map(current).set(imageSlotKey(draft.slot.instanceId, draft.slot.path), draft));
  }, []);

  const clearDraft = useCallback((key: string) => {
    setDrafts((current) => {
      if (!current.has(key)) return current;
      const next = new Map(current);
      next.delete(key);
      return next;
    });
  }, []);

  const open = useCallback((slot: ArchitectureImageSlot, mode: ImageEditMode = "save") => {
    setTarget({ slot, mode });
  }, []);

  const submit = useCallback(async (entries: readonly { key: string; draft: ImageDraft }[]) => {
    if (saveLock.current || !entries.length) return false;
    if (!canEdit || pageVersion === undefined || !initiatedAt) {
      toast.error(blockedReason ?? NOT_EDITABLE);
      return false;
    }
    saveLock.current = true;
    const allRemovals = entries.every(({ draft }) => draft.kind === "remove");
    const hasRemovals = entries.some(({ draft }) => draft.kind === "remove");
    try {
      const edits: ArchitecturePageEditOp[] = entries.map(({ draft }) => (
        draft.kind === "remove"
          ? {
              op: "image_removal",
              instance_id: draft.slot.instanceId,
              path: draft.slot.path,
            }
          : {
              op: "image",
              instance_id: draft.slot.instanceId,
              path: draft.slot.path,
              url: draft.url.trim(),
              alt: draft.alt.trim(),
            }
      ));
      const result = await mutation.mutateAsync({
        page_version: pageVersion,
        initiated_at: initiatedAt,
        edits,
      });
      setDrafts((current) => {
        const next = new Map(current);
        for (const { key } of entries) next.delete(key);
        return next;
      });
      if (!result.created) {
        toast.info(entries.length === 1 ? "No changes to save." : "Those image changes are already on the page.");
      } else {
        showVersion(result.version);
        if (allRemovals) {
          toast.success(entries.length === 1 ? "Image removed" : `${entries.length} images removed`);
        } else if (hasRemovals) {
          toast.success("Image changes saved");
        } else {
          toast.success(entries.length === 1 ? "Image saved" : `${entries.length} images saved`);
        }
      }
      return true;
    } catch (error) {
      const message = architectureEditError(error, allRemovals ? "Couldn’t remove the image. Try again." : "Couldn’t save the images. Try again.");
      const failed = entries[architectureEditErrorIndex(error) ?? -1];
      if (failed) {
        setDrafts((current) => new Map(current).set(failed.key, { ...failed.draft, error: message }));
      } else {
        // A 409 already refetches the page (the mutation invalidates it); the drafts stay for another save.
        toast.error(isArchitectureEditConflict(error) ? `${message} Your changes are kept. Save again.` : message);
      }
      return false;
    } finally {
      saveLock.current = false;
    }
  }, [blockedReason, canEdit, initiatedAt, mutation, pageVersion, showVersion]);

  const save = useCallback((keys: readonly string[]) => submit(keys.flatMap((key) => {
    const draft = draftsRef.current.get(key);
    return draft ? [{ key, draft }] : [];
  })), [submit]);

  const value = useMemo<ArchitectureImagesValue>(() => ({
    businessId,
    pageId,
    enabled: canEdit,
    blockedReason: canEdit ? null : blockedReason ?? NOT_EDITABLE,
    index,
    drafts,
    setDraft,
    clearDraft,
    open,
    save,
    saving: mutation.isPending,
  }), [blockedReason, businessId, canEdit, clearDraft, drafts, index, mutation.isPending, open, pageId, save, setDraft]);

  const targetKey = target ? imageSlotKey(target.slot.instanceId, target.slot.path) : null;
  return (
    <ArchitectureImagesContext.Provider value={value}>
      {children}
      {target && targetKey && (
        <ImageEditDialog
          key={targetKey}
          slot={target.slot}
          mode={target.mode}
          draft={drafts.get(targetKey)}
          businessId={businessId}
          pageId={pageId}
          saving={mutation.isPending}
          onStage={setDraft}
          onSave={(draft) => {
            setDraft(draft);
            return submit([{ key: targetKey, draft }]);
          }}
          onRemove={() => {
            const removalDraft: ImageDraft = { kind: "remove", slot: target.slot };
            setDraft(removalDraft);
            if (target.mode === "stage") return Promise.resolve(true);
            return submit([{ key: targetKey, draft: removalDraft }]);
          }}
          onClose={() => setTarget(null)}
        />
      )}
    </ArchitectureImagesContext.Provider>
  );
}
