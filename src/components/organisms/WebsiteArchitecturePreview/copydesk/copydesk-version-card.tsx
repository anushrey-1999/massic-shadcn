"use client";

import { FilePenLine, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MassicAmoebaLoader } from "@/components/ui/massic-amoeba-loader";
import type { PageVersion } from "@/components/massic-agent/types";
import { cn } from "@/lib/utils";
import { changeMarks, changeSummary } from "./change-marks";
import { useCopydesk } from "./copydesk-context";

/** The edit a copydesk turn saved. Only the page's current version offers Undo, which restores the one before it. */
export function CopydeskVersionCard({ version }: { version: PageVersion | undefined }) {
  const { page, undo, undoing, showVersion } = useCopydesk();
  if (!version) {
    return (
      <p className="flex items-center gap-2 text-xs text-general-muted-foreground">
        <FilePenLine aria-hidden className="size-3.5" />
        Page updated
      </p>
    );
  }
  const current = page?.pageVersion === version.version;
  // The page refetch lands after turn_end, so a newer version is briefly ahead of the page.
  const replaced = page?.pageVersion != null && page.pageVersion > version.version;
  const title = version.kind === "restore" && version.restored_from != null
    ? `Restored version ${version.restored_from}`
    : version.title || "Page updated";
  const marks = changeMarks(version);
  const markable = marks.marked.size > 0 || marks.sections.size > 0;
  return (
    <div className={cn(
      "flex w-full flex-wrap items-center gap-3 rounded-lg border border-general-border bg-general-primary-foreground p-3",
      replaced && "opacity-80",
    )}>
      <FilePenLine aria-hidden className="size-4 shrink-0 text-general-muted-foreground" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-general-foreground">{title}</p>
        <p className="text-xs text-general-muted-foreground">
          {changeSummary(version)} · Version {version.version}{replaced ? " · Replaced by a newer version" : ""}
        </p>
      </div>
      {current && (
        <div className="flex shrink-0 items-center gap-1">
          {markable && (
            <Button type="button" variant="ghost" size="sm" onClick={() => showVersion(version)}>
              Show changes
            </Button>
          )}
          {version.version > 1 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={undoing}
              aria-busy={undoing}
              onClick={() => undo(version.version - 1)}
            >
              {undoing ? <MassicAmoebaLoader size={14} label={null} /> : <Undo2 aria-hidden />}
              {undoing ? "Undoing…" : "Undo"}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
