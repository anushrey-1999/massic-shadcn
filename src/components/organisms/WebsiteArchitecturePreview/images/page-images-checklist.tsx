"use client";

import { useState } from "react";
import { CircleAlert, CircleCheck, ImageIcon, Loader2, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { imageSlotKey, type ArchitectureImageEntry } from "@/lib/website-architecture-images";
import { cn } from "@/lib/utils";
import { useArchitectureImages } from "./architecture-images-context";

// `fields.items.1.image_ref` is the second item; several items in one section otherwise read the same.
function itemLabel(path: string) {
  const match = /\.(\d+)\.[^.]+$/.exec(path);
  return match ? `Item ${Number(match[1]) + 1}` : null;
}

function Thumbnail({ kind, url }: { kind: ArchitectureImageEntry["kind"]; url?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const Icon = kind === "video" ? Video : ImageIcon;
  return (
    <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-general-border bg-muted/40">
      {url && kind === "image" && failed !== url ? (
        // eslint-disable-next-line @next/next/no-img-element -- any host the user links or uploads to
        <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" onError={() => setFailed(url)} />
      ) : (
        <Icon aria-hidden className="size-4 text-muted-foreground" />
      )}
    </div>
  );
}

/** Shows the page's media slots and saves staged additions and replacements together. */
export function PageImagesChecklist() {
  const images = useArchitectureImages();
  if (!images || !images.index.list.length) return null;
  const { index, drafts, clearDraft, open, save, saving, enabled, blockedReason } = images;
  const ready = [...drafts.keys()].filter((key) => index.byKey.has(key));
  const hasRemovals = ready.some((key) => drafts.get(key)?.kind === "remove");
  const count = index.placeholders.length;

  return (
    <section aria-labelledby="page-images-title" className="space-y-3">
      <div className="space-y-1">
        <h3 id="page-images-title" className="text-sm font-medium">Page images ({index.list.length})</h3>
        {count > 0 && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CircleAlert aria-hidden className="size-3 shrink-0 text-amber-600" />
            {count === 1 ? "1 required image to add" : `${count} required images to add`}
          </p>
        )}
        {!enabled && blockedReason && <p className="text-xs text-muted-foreground">{blockedReason}</p>}
      </div>

      {/* Radix's table wrapper can size to the row text and push the action buttons out of view. */}
      <ScrollArea type="auto" className="rounded-md border border-general-border bg-background [&>[data-slot=scroll-area-viewport]]:max-h-[min(40dvh,22rem)] [&>[data-slot=scroll-area-viewport]>div]:block!">
        <ul className="divide-y divide-general-border">
          {index.list.map((entry) => {
            const key = imageSlotKey(entry.instanceId, entry.path);
            const draft = drafts.get(key);
            const stagedRemoval = draft?.kind === "remove";
            const stagedUrl = draft && draft.kind !== "remove" ? draft.url : undefined;
            const noun = entry.kind === "video" ? "video" : "image";
            const label = entry.asset.need || entry.asset.alt || (entry.kind === "video" ? "Video" : "Image");
            const action = stagedRemoval ? "Undo" : draft ? "Change" : entry.missing ? `Add ${noun}` : `Replace ${noun}`;
            const where = [entry.sectionLabel, itemLabel(entry.path)].filter(Boolean).join(" · ");
            return (
              <li key={key} className="flex items-center gap-3 p-2.5">
                <div className={cn(stagedRemoval && "opacity-40")}>
                  <Thumbnail kind={entry.kind} url={stagedUrl ?? (entry.missing ? undefined : entry.asset.url)} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className={cn("flex min-w-0 items-start gap-1 text-sm", stagedRemoval && "line-through text-muted-foreground")}>
                    {entry.missing && !stagedRemoval && <span aria-hidden className="shrink-0 font-medium text-destructive">*</span>}
                    <span className="line-clamp-2 min-w-0 wrap-anywhere">{label}</span>
                    {entry.missing && !stagedRemoval && <span className="sr-only">(required)</span>}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{where}</p>
                  {draft && (
                    <p role={draft.error ? "alert" : undefined}
                      className={cn(
                        "mt-0.5 flex items-center gap-1 text-xs",
                        draft.error ? "text-destructive" : stagedRemoval ? "text-amber-700" : "text-emerald-700",
                      )}>
                      {draft.error ? <CircleAlert aria-hidden className="size-3 shrink-0" /> : <CircleCheck aria-hidden className="size-3 shrink-0" />}
                      <span className="min-w-0 wrap-break-word">
                        {draft.error ?? (stagedRemoval ? "Marked for removal" : "Ready to save")}
                      </span>
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="shrink-0"
                  disabled={!enabled || saving}
                  aria-label={`${action}: ${label} (${where})`}
                  onClick={() => (stagedRemoval ? clearDraft(key) : open(entry, "stage"))}
                >
                  {action}
                </Button>
              </li>
            );
          })}
        </ul>
      </ScrollArea>

      {ready.length > 0 && (
        <div className="flex justify-end">
          <Button type="button" size="sm" disabled={!enabled || saving} onClick={() => void save(ready)}>
            {saving && <Loader2 className="size-4 animate-spin" />}
            {saving
              ? "Saving…"
              : hasRemovals
                ? ready.length === 1 ? "Save 1 change" : `Save ${ready.length} changes`
                : ready.length === 1 ? "Save 1 image" : `Save ${ready.length} images`}
          </Button>
        </div>
      )}
    </section>
  );
}
