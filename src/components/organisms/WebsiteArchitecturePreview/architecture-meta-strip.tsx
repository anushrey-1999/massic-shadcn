"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, CircleAlert, Loader2, Pencil, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  architectureEditError,
  isArchitectureEditConflict,
  useSaveArchitectureEdits,
  type ArchitectureMetaEditOp,
} from "@/hooks/use-website-architecture-content";
import { cn } from "@/lib/utils";
import type { ArchitectureContentArtifact } from "@/types/website-architecture-content-types";

const DEBOUNCE_MS = 800;
const SAVED_NOTICE_MS = 2200;
const TITLE_SOFT_LIMIT = 60;
const DESCRIPTION_SOFT_LIMIT = 160;

type MetaField = "title_tag" | "meta_description";
type SaveStatus = "idle" | "saving" | "saved" | "error";

function formatSearchBreadcrumb(site?: string, pageUrl?: string | null) {
  const rawPage = pageUrl?.trim() ?? "";
  const rawSite = site?.trim() ?? "";
  let host = "";
  let pathname = "";

  if (rawPage && /^https?:\/\//i.test(rawPage)) {
    try {
      const parsed = new URL(rawPage);
      host = parsed.hostname.replace(/^www\./i, "");
      pathname = parsed.pathname;
    } catch {
      // Fallback below.
    }
  } else {
    if (rawSite) {
      try {
        const parsed = new URL(/^https?:\/\//i.test(rawSite) ? rawSite : `https://${rawSite}`);
        host = parsed.hostname.replace(/^www\./i, "");
      } catch {
        host = rawSite.replace(/^https?:\/\//i, "").replace(/^www\./i, "").split("/")[0] ?? "";
      }
    }
    pathname = rawPage;
  }

  const segments = pathname
    .split("/")
    .map((segment) => {
      try {
        return decodeURIComponent(segment).trim();
      } catch {
        return segment.trim();
      }
    })
    .filter(Boolean);

  if (!host && !segments.length) return "Search preview";
  return [host, ...segments].filter(Boolean).join(" › ");
}

export function ArchitectureMetaStrip({
  businessId,
  pageId,
  artifact,
  site,
  enabled,
  blockedReason,
}: {
  businessId: string;
  pageId: string;
  artifact: ArchitectureContentArtifact;
  site?: string;
  enabled: boolean;
  blockedReason: string | null;
}) {
  const serverTitle = artifact.assembly?.meta?.title_tag ?? "";
  const serverDesc = artifact.assembly?.meta?.meta_description ?? "";
  const pageVersion = artifact.page_version;
  const initiatedAt = artifact.initiated_at;
  const canEdit = enabled && pageVersion !== undefined && Boolean(initiatedAt);
  const breadcrumb = useMemo(
    () =>
      formatSearchBreadcrumb(
        site || artifact.inputs?.business?.site_url,
        artifact.inputs?.page?.final_url || artifact.inputs?.page?.current_url,
      ),
    [artifact.inputs?.business?.site_url, artifact.inputs?.page?.current_url, artifact.inputs?.page?.final_url, site],
  );

  const [title, setTitle] = useState(serverTitle);
  const [desc, setDesc] = useState(serverDesc);
  const [editing, setEditing] = useState<MetaField | null>(null);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mutation = useSaveArchitectureEdits(businessId, pageId);

  const draftRef = useRef({ title, desc });
  draftRef.current = { title, desc };
  const serverRef = useRef({ title: serverTitle, desc: serverDesc });
  const versionRef = useRef(pageVersion);
  const initiatedRef = useRef(initiatedAt);
  const editingRef = useRef(editing);
  editingRef.current = editing;
  const inFlightRef = useRef(false);
  const queuedRef = useRef(false);
  const debounceRef = useRef<number | null>(null);
  const savedTimerRef = useRef<number | null>(null);

  // Sync external updates (e.g. Copydesk edit or version restore) for fields not actively being typed into.
  useEffect(() => {
    const prevServer = serverRef.current;
    serverRef.current = { title: serverTitle, desc: serverDesc };
    if (prevServer.title !== serverTitle && editingRef.current !== "title_tag" && !inFlightRef.current) {
      setTitle(serverTitle);
    }
    if (prevServer.desc !== serverDesc && editingRef.current !== "meta_description" && !inFlightRef.current) {
      setDesc(serverDesc);
    }
  }, [serverTitle, serverDesc]);

  useEffect(() => {
    versionRef.current = pageVersion;
    initiatedRef.current = initiatedAt;
  }, [pageVersion, initiatedAt]);

  const clearDebounce = useCallback(() => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
  }, []);

  const clearSavedTimer = useCallback(() => {
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
      savedTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => {
    clearDebounce();
    clearSavedTimer();
  }, [clearDebounce, clearSavedTimer]);

  const flushSave = useCallback(async () => {
    clearDebounce();
    if (!canEdit) return;

    const currentTitle = draftRef.current.title;
    const currentDesc = draftRef.current.desc;
    const titleChanged = currentTitle !== serverRef.current.title;
    const descChanged = currentDesc !== serverRef.current.desc;
    if (!titleChanged && !descChanged) return;

    if (inFlightRef.current) {
      queuedRef.current = true;
      return;
    }

    const version = versionRef.current;
    const initiated = initiatedRef.current;
    if (version === undefined || !initiated) return;

    const metaEdit: ArchitectureMetaEditOp = {
      op: "meta",
      ...(titleChanged ? { title_tag: currentTitle } : {}),
      ...(descChanged ? { meta_description: currentDesc } : {}),
    };

    inFlightRef.current = true;
    queuedRef.current = false;
    clearSavedTimer();
    setStatus("saving");
    setErrorMessage(null);

    try {
      const result = await mutation.mutateAsync({
        page_version: version,
        initiated_at: initiated,
        edits: [metaEdit],
      });
      versionRef.current = result.version.version;
      serverRef.current = {
        title: titleChanged ? currentTitle : serverRef.current.title,
        desc: descChanged ? currentDesc : serverRef.current.desc,
      };
      setStatus("saved");
      savedTimerRef.current = window.setTimeout(() => {
        setStatus((current) => (current === "saved" ? "idle" : current));
      }, SAVED_NOTICE_MS);
    } catch (error) {
      const msg = architectureEditError(error, "Couldn’t save SEO details.");
      setStatus("error");
      setErrorMessage(
        isArchitectureEditConflict(error)
          ? `${msg} Your draft is kept — try saving again.`
          : msg,
      );
    } finally {
      inFlightRef.current = false;
      if (queuedRef.current) {
        queuedRef.current = false;
        void flushSave();
      }
    }
  }, [canEdit, clearDebounce, clearSavedTimer, mutation]);

  const scheduleSave = useCallback(() => {
    clearDebounce();
    debounceRef.current = window.setTimeout(() => {
      void flushSave();
    }, DEBOUNCE_MS);
  }, [clearDebounce, flushSave]);

  const handleChange = (field: MetaField, value: string) => {
    if (field === "title_tag") {
      setTitle(value);
      draftRef.current.title = value;
    } else {
      setDesc(value);
      draftRef.current.desc = value;
    }
    if (status === "error") setErrorMessage(null);
    scheduleSave();
  };

  const cancelField = (field: MetaField) => {
    clearDebounce();
    if (field === "title_tag") {
      setTitle(serverRef.current.title);
      draftRef.current.title = serverRef.current.title;
    } else {
      setDesc(serverRef.current.desc);
      draftRef.current.desc = serverRef.current.desc;
    }
    setEditing(null);
    if (status === "error") {
      setStatus("idle");
      setErrorMessage(null);
    }
  };

  const commitAndClose = () => {
    setEditing(null);
    void flushSave();
  };

  return (
    <section
      aria-label="Search snippet preview"
      className="border-b border-general-border bg-general-primary-foreground/60 px-4 py-3.5 @2xl:px-8"
    >
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="flex min-w-0 items-center gap-1.5 text-xs text-general-muted-foreground">
          <Search aria-hidden className="size-3.5 shrink-0" />
          <span className="truncate">{breadcrumb}</span>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {status === "saving" && (
            <span role="status" className="inline-flex items-center gap-1.5 text-xs text-general-muted-foreground">
              <Loader2 aria-hidden className="size-3 animate-spin" />
              Saving…
            </span>
          )}
          {status === "saved" && (
            <span role="status" className="inline-flex items-center gap-1 text-xs text-emerald-700">
              <Check aria-hidden className="size-3.5" />
              Saved
            </span>
          )}
          {status === "error" && (
            <div role="alert" className="inline-flex items-center gap-1.5 text-xs text-destructive">
              <CircleAlert aria-hidden className="size-3.5 shrink-0" />
              <span className="max-w-xs truncate">{errorMessage ?? "Couldn’t save."}</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-5 px-1.5 text-xs text-destructive hover:text-destructive"
                onClick={() => void flushSave()}
              >
                Retry
              </Button>
            </div>
          )}
          <span className="flex items-center gap-2 text-[11px] text-general-muted-foreground">
            <span>
              Title <CharCount count={title.length} limit={TITLE_SOFT_LIMIT} />
            </span>
            <span aria-hidden>·</span>
            <span>
              Desc <CharCount count={desc.length} limit={DESCRIPTION_SOFT_LIMIT} />
            </span>
          </span>
        </div>
      </div>

      <div className="max-w-2xl space-y-1">
        {editing === "title_tag" ? (
          <div className="space-y-1">
            <Input
              autoFocus
              aria-label="Meta title"
              value={title}
              placeholder="Add an SEO title…"
              className="h-8 bg-background text-sm font-medium"
              onChange={(event) => handleChange("title_tag", event.target.value)}
              onBlur={commitAndClose}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  commitAndClose();
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  cancelField("title_tag");
                }
              }}
            />
            <p className="text-[11px] text-general-muted-foreground">
              Auto-saves as you type · Enter to finish · Esc to cancel
            </p>
          </div>
        ) : (
          <button
            type="button"
            disabled={!canEdit}
            title={!canEdit ? blockedReason ?? undefined : "Click to edit meta title"}
            onClick={() => canEdit && setEditing("title_tag")}
            className={cn(
              "group -mx-1.5 flex w-[calc(100%+0.75rem)] min-w-0 items-center gap-2 rounded-md px-1.5 py-0.5 text-left transition-colors",
              canEdit
                ? "cursor-pointer hover:bg-background/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                : "cursor-default",
            )}
          >
            <span
              className={cn(
                "min-w-0 truncate text-base leading-snug font-medium",
                title.trim() ? "text-blue-700 group-hover:underline" : "text-general-muted-foreground",
              )}
            >
              {title.trim() || "Add an SEO title…"}
            </span>
            {canEdit && (
              <Pencil
                aria-hidden
                className="size-3.5 shrink-0 text-general-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
              />
            )}
          </button>
        )}

        {editing === "meta_description" ? (
          <div className="space-y-1 pt-0.5">
            <Textarea
              autoFocus
              rows={2}
              aria-label="Meta description"
              value={desc}
              placeholder="Add a meta description…"
              className="min-h-[58px] resize-none bg-background text-sm leading-relaxed"
              onChange={(event) => handleChange("meta_description", event.target.value)}
              onBlur={commitAndClose}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  cancelField("meta_description");
                }
              }}
            />
            <p className="text-[11px] text-general-muted-foreground">
              Auto-saves as you type · Click away to finish · Esc to cancel
            </p>
          </div>
        ) : (
          <button
            type="button"
            disabled={!canEdit}
            title={!canEdit ? blockedReason ?? undefined : "Click to edit meta description"}
            onClick={() => canEdit && setEditing("meta_description")}
            className={cn(
              "group -mx-1.5 flex w-[calc(100%+0.75rem)] min-w-0 items-start gap-2 rounded-md px-1.5 py-0.5 text-left transition-colors",
              canEdit
                ? "cursor-pointer hover:bg-background/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                : "cursor-default",
            )}
          >
            <span
              className={cn(
                "line-clamp-2 min-w-0 text-sm leading-relaxed",
                desc.trim() ? "text-general-secondary-foreground" : "text-general-muted-foreground",
              )}
            >
              {desc.trim() || "Add a meta description…"}
            </span>
            {canEdit && (
              <Pencil
                aria-hidden
                className="mt-1 size-3.5 shrink-0 text-general-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
              />
            )}
          </button>
        )}
      </div>
    </section>
  );
}

function CharCount({ count, limit }: { count: number; limit: number }) {
  const over = count > limit;
  return (
    <span
      className={cn(
        "text-[11px] tabular-nums",
        over ? "font-medium text-amber-700" : "text-general-muted-foreground",
      )}
    >
      {count}/{limit}
    </span>
  );
}
