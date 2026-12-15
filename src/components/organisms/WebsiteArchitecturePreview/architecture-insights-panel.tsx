"use client";

import { useMemo, useState, type RefObject } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  ClipboardCheck,
  CircleAlert,
  CircleDashed,
  GitCompareArrows,
  Scissors,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { sectionLabelOf } from "@/lib/website-architecture-images";
import { cn } from "@/lib/utils";
import type {
  ArchitectureAssemblyChange,
  ArchitectureAssemblySection,
  ArchitectureContentArtifact,
  ArchitectureContentFinding,
  ArchitectureFindingActor,
  ArchitectureFindingHistoryEntry,
  ArchitectureFindingSeverity,
  ArchitectureFindingStatus,
} from "@/types/website-architecture-content-types";

export const insightTabs = [
  { id: "findings", label: "Findings", icon: ClipboardCheck },
  { id: "changes", label: "Changes", icon: GitCompareArrows },
  { id: "gaps", label: "Gaps", icon: CircleDashed },
  { id: "issues", label: "Issues", icon: CircleAlert },
] as const;

export type ArchitectureInsightsTab = (typeof insightTabs)[number]["id"];

export function getPageInsights(artifact?: ArchitectureContentArtifact | null) {
  return {
    findings: artifact?.review?.findings ?? [],
    changes: artifact?.assembly?.changes ?? [],
    gaps: artifact?.notes?.gaps ?? [],
    issues: artifact?.notes?.issues ?? [],
  };
}

const SEVERITY_STYLES: Record<ArchitectureFindingSeverity, string> = {
  P0: "border-red-200 bg-red-50 text-red-700",
  P1: "border-amber-200 bg-amber-50 text-amber-700",
  P2: "border-general-border bg-secondary text-general-secondary-foreground",
};

const STATUS_META: Record<ArchitectureFindingStatus, { label: string; className: string }> = {
  open: {
    label: "Open",
    className: "border-red-200 bg-red-50 text-red-700",
  },
  waiting_answer: {
    label: "Waiting answer",
    className: "border-amber-200 bg-amber-50 text-amber-700",
  },
  addressed: {
    label: "Addressed",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  resolved: {
    label: "Resolved",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  dismissed: {
    label: "Dismissed",
    className: "border-general-border bg-secondary text-general-muted-foreground",
  },
};

const ACTOR_LABELS: Record<ArchitectureFindingActor, string> = {
  reviewer: "Reviewer",
  content: "Writer",
};

function formatRuleId(ruleId: string) {
  return ruleId.replace(/[_.-]+/g, " ").trim();
}

function scrollToSection(previewRef: RefObject<HTMLElement | null>, instanceId: string) {
  const root = previewRef.current;
  if (!root || !instanceId) return;
  const target = root.querySelector<HTMLElement>(`[data-instance-id="${CSS.escape(instanceId)}"]`);
  if (!target) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "center" });
  target.removeAttribute("data-copydesk-focus");
  void target.offsetWidth;
  target.setAttribute("data-copydesk-focus", "");
  window.setTimeout(() => target.removeAttribute("data-copydesk-focus"), 1300);
}

export function ArchitectureInsightsPanel({
  tab,
  onTabChange,
  onClose,
  insights,
  sections,
  previewRef,
  className,
}: {
  tab: ArchitectureInsightsTab;
  onTabChange: (tab: ArchitectureInsightsTab) => void;
  onClose: () => void;
  insights: ReturnType<typeof getPageInsights>;
  sections: ArchitectureAssemblySection[];
  previewRef: RefObject<HTMLElement | null>;
  className?: string;
}) {
  const sectionLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const section of sections) {
      if (section.instance_id) {
        map.set(section.instance_id, sectionLabelOf(section.registry_id));
      }
    }
    return map;
  }, [sections]);

  return (
    <section
      aria-label="Page insights"
      className={cn("flex h-full min-h-0 min-w-0 flex-col bg-background", className)}
    >
      <Tabs
        value={tab}
        onValueChange={(value) => onTabChange(value as ArchitectureInsightsTab)}
        className="flex min-h-0 flex-1 flex-col gap-0"
      >
        <header className="flex min-h-12 shrink-0 items-center py-2 justify-between gap-2 border-b border-general-border pr-2 pl-3">
          <TabsList className="flex h-auto min-w-0 flex-wrap rounded-md bg-secondary p-0.5">
            {insightTabs.map(({ id, label }) => (
              <TabsTrigger
                key={id}
                value={id}
                className="h-7 flex-auto gap-1.5 rounded-[5px] px-2 text-xs font-medium text-general-muted-foreground data-[state=active]:bg-background data-[state=active]:text-general-foreground data-[state=active]:shadow-xs"
              >
                <span>{label}</span>
                <CountPill count={insights[id].length} active={tab === id} />
              </TabsTrigger>
            ))}
          </TabsList>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Close panel"
            onClick={onClose}
          >
            <X aria-hidden className="size-4" />
          </Button>
        </header>

        <TabsContent value="findings" className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <FindingsList findings={insights.findings} />
        </TabsContent>

        <TabsContent value="changes" className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <ChangesList changes={insights.changes} sectionLabels={sectionLabels} previewRef={previewRef} />
        </TabsContent>
        {insightTabs.map(({ id, icon: Icon }) => {
          if (id !== "gaps" && id !== "issues") return null;
          const notes = insights[id];
          return (
            <TabsContent key={id} value={id} className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
              {notes.length ? (
                <div className={id === "gaps" ? "space-y-2" : "space-y-3"}>
                  {notes.map((note, index) =>
                    "text" in note ? (
                      <article key={index} className="rounded-lg border border-general-border px-3 py-2 text-sm text-general-foreground [overflow-wrap:anywhere]">
                        <p>{note.text}</p>
                        {note.reason?.trim() && (
                          <p className="mt-1 text-xs text-general-muted-foreground">{note.reason}</p>
                        )}
                      </article>
                    ) : (
                      <article key={index} className="rounded-lg border border-general-border bg-background p-3.5 shadow-xs [overflow-wrap:anywhere]">
                        <p className="text-sm leading-relaxed text-general-foreground">{note.message}</p>
                      </article>
                    ),
                  )}
                </div>
              ) : (
                <EmptyPanelState
                  icon={<Icon aria-hidden className="size-5 text-general-muted-foreground" />}
                  title={`No ${id}`}
                  description={`No ${id} were recorded for this page.`}
                />
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </section>
  );
}

function CountPill({ count, active }: { count: number; active: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-4 min-w-4 items-center justify-center rounded-[4px] px-1 text-[11px] font-medium tabular-nums",
        active
          ? "bg-general-foreground text-background"
          : "bg-general-border text-general-secondary-foreground",
      )}
    >
      {count}
    </span>
  );
}

function FindingsList({ findings }: { findings: ArchitectureContentFinding[] }) {
  const [statusFilter, setStatusFilter] = useState<ArchitectureFindingStatus | "all">("all");

  const statusCounts = useMemo(() => {
    const counts = new Map<ArchitectureFindingStatus, number>();
    for (const item of findings) {
      counts.set(item.status, (counts.get(item.status) ?? 0) + 1);
    }
    return counts;
  }, [findings]);

  const activeFilter =
    statusFilter !== "all" && !statusCounts.has(statusFilter) ? "all" : statusFilter;

  const visible = useMemo(
    () => (activeFilter === "all" ? findings : findings.filter((item) => item.status === activeFilter)),
    [activeFilter, findings],
  );

  if (!findings.length) {
    return (
      <EmptyPanelState
        icon={<ClipboardCheck aria-hidden className="size-5 text-general-muted-foreground" />}
        title="No review findings"
        description="This page has no recorded review findings."
      />
    );
  }

  const statuses = [...statusCounts.keys()];

  return (
    <div className="space-y-3">
      {statuses.length > 1 && (
        <div role="group" aria-label="Filter findings by status" className="flex flex-wrap gap-1.5">
          <FilterChip
            active={activeFilter === "all"}
            label={`All (${findings.length})`}
            onClick={() => setStatusFilter("all")}
          />
          {statuses.map((status) => (
            <FilterChip
              key={status}
              active={activeFilter === status}
              label={`${STATUS_META[status]?.label ?? status} (${statusCounts.get(status) ?? 0})`}
              onClick={() => setStatusFilter(status)}
            />
          ))}
        </div>
      )}
      <div className="space-y-3">
        {visible.map((finding, index) => (
          <FindingCard key={finding.id || `${finding.rule_id}-${index}`} finding={finding} />
        ))}
      </div>
    </div>
  );
}

function FilterChip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex h-6 cursor-pointer items-center rounded-[4px] border px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "border-general-foreground bg-general-foreground text-background"
          : "border-general-border bg-background text-general-muted-foreground hover:bg-secondary hover:text-general-foreground",
      )}
    >
      {label}
    </button>
  );
}

function FindingCard({ finding }: { finding: ArchitectureContentFinding }) {
  const statusMeta = STATUS_META[finding.status] ?? {
    label: finding.status,
    className: "border-general-border bg-secondary text-general-muted-foreground",
  };
  const severityClass =
    SEVERITY_STYLES[finding.severity] ??
    "border-general-border bg-secondary text-general-secondary-foreground";
  const history = Array.isArray(finding.history) ? finding.history : [];

  return (
    <article className="space-y-2.5 rounded-lg border border-general-border bg-background p-3.5 shadow-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant="outline" className={cn("h-5 rounded-[4px] px-1.5 text-[11px] font-medium", severityClass)}>
          {finding.severity}
        </Badge>
        <Badge variant="outline" className={cn("h-5 rounded-[4px] px-1.5 text-[11px] font-medium", statusMeta.className)}>
          {statusMeta.label}
        </Badge>
        {finding.rule_id && (
          <span className="min-w-0 truncate text-xs text-general-muted-foreground" title={finding.rule_id}>
            {formatRuleId(finding.rule_id)}
          </span>
        )}
      </div>

      {finding.quote?.trim() && (
        <blockquote className="border-l-2 border-general-border pl-3 text-sm leading-relaxed text-general-secondary-foreground">
          {finding.quote}
        </blockquote>
      )}

      {finding.fix?.trim() && (
        <div className="space-y-0.5">
          <p className="text-xs font-medium text-general-muted-foreground">Suggested fix</p>
          <p className="text-sm leading-relaxed text-general-foreground">{finding.fix}</p>
        </div>
      )}

      {finding.question?.trim() && (
        <div className="space-y-0.5">
          <p className="text-xs font-medium text-general-muted-foreground">Question</p>
          <p className="text-sm leading-relaxed text-general-foreground">{finding.question}</p>
        </div>
      )}

      {history.length > 1 && <FindingHistory entries={history} />}
    </article>
  );
}

function FindingHistory({ entries }: { entries: ArchitectureFindingHistoryEntry[] }) {
  const [open, setOpen] = useState(false);

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-t border-general-border pt-2">
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-general-muted-foreground transition-colors hover:text-general-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-[4px]"
        >
          <ChevronDown
            aria-hidden
            className={cn("size-3.5 transition-transform", open && "rotate-180")}
          />
          {open ? "Hide activity" : `Activity (${entries.length})`}
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2 space-y-2">
        {entries.map((entry, index) => {
          const statusLabel = STATUS_META[entry.status]?.label ?? entry.status;
          const actorLabel = ACTOR_LABELS[entry.actor] ?? entry.actor;
          return (
            <div
              key={`${entry.at}-${entry.status}-${index}`}
              className="rounded-md bg-general-primary-foreground px-2.5 py-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2 text-general-secondary-foreground">
                <span className="font-medium">{statusLabel}</span>
                <span className="text-general-muted-foreground">{actorLabel}</span>
              </div>
              {entry.note?.trim() && (
                <p className="mt-1 leading-relaxed text-general-muted-foreground">{entry.note}</p>
              )}
            </div>
          );
        })}
      </CollapsibleContent>
    </Collapsible>
  );
}

function ChangesList({
  changes,
  sectionLabels,
  previewRef,
}: {
  changes: ArchitectureAssemblyChange[];
  sectionLabels: Map<string, string>;
  previewRef: RefObject<HTMLElement | null>;
}) {
  if (!changes.length) {
    return (
      <EmptyPanelState
        icon={<GitCompareArrows aria-hidden className="size-5 text-general-muted-foreground" />}
        title="No assembly changes"
        description="No draft-to-page changes were recorded for this page."
      />
    );
  }

  return (
    <div className="space-y-3">
      {changes.map((change, index) => (
        <ChangeCard
          key={`${change.section || "cut"}-${index}`}
          change={change}
          sectionLabel={change.section ? sectionLabels.get(change.section) ?? null : null}
          previewRef={previewRef}
        />
      ))}
    </div>
  );
}

function ChangeCard({
  change,
  sectionLabel,
  previewRef,
}: {
  change: ArchitectureAssemblyChange;
  sectionLabel: string | null;
  previewRef: RefObject<HTMLElement | null>;
}) {
  const isCut = !change.section.trim() && !change.page.trim();
  const canJump = Boolean(change.section.trim() && sectionLabel);

  return (
    <article className="space-y-2.5 rounded-lg border border-general-border bg-background p-3.5 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        {isCut ? (
          <Badge
            variant="outline"
            className="h-5 gap-1 rounded-[4px] border-general-border bg-secondary px-1.5 text-[11px] font-medium text-general-muted-foreground"
          >
            <Scissors aria-hidden className="size-3" />
            Cut
          </Badge>
        ) : canJump ? (
          <button
            type="button"
            onClick={() => scrollToSection(previewRef, change.section)}
            className="inline-flex h-6 max-w-full cursor-pointer items-center gap-1 rounded-[4px] border border-general-border bg-secondary px-2 text-xs font-medium text-general-secondary-foreground transition-colors hover:bg-general-border hover:text-general-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="truncate">{sectionLabel}</span>
            <ArrowUpRight aria-hidden className="size-3 shrink-0 text-general-muted-foreground" />
          </button>
        ) : (
          <Badge
            variant="outline"
            className="h-5 max-w-full rounded-[4px] border-general-border bg-secondary px-1.5 text-[11px] font-medium text-general-secondary-foreground"
          >
            <span className="truncate">{sectionLabel ?? (change.section || "Updated")}</span>
          </Badge>
        )}
      </div>

      {change.draft?.trim() && (
        <div className="space-y-1">
          <p className="text-xs font-medium text-general-muted-foreground">Draft</p>
          <p className="rounded-md bg-general-primary-foreground px-3 py-2 text-sm leading-relaxed text-general-secondary-foreground">
            {change.draft}
          </p>
        </div>
      )}

      {change.page?.trim() ? (
        <div className="space-y-1">
          <p className="text-xs font-medium text-general-muted-foreground">Page</p>
          <p className="rounded-md border border-general-border/80 bg-background px-3 py-2 text-sm leading-relaxed text-general-foreground">
            {change.page}
          </p>
        </div>
      ) : (
        <p className="text-xs text-general-muted-foreground">Removed from final page</p>
      )}

      {change.reason?.trim() && (
        <p className="border-t border-general-border pt-2 text-xs leading-relaxed text-general-muted-foreground">
          {change.reason}
        </p>
      )}
    </article>
  );
}

function EmptyPanelState({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-2 px-4 text-center">
      <div className="flex size-10 items-center justify-center rounded-lg bg-secondary">{icon}</div>
      <p className="text-sm font-medium text-general-foreground">{title}</p>
      <p className="max-w-[240px] text-xs leading-relaxed text-general-muted-foreground">
        {description}
      </p>
    </div>
  );
}
