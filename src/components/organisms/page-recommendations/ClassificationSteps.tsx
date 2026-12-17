"use client"

import { useState, type ReactNode } from "react"
import { ChevronDown, Loader2, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { SmartSitemapPagination } from "@/components/organisms/smart-sitemap/SmartSitemapPagination"
import {
  RECOMMENDATION_STATUSES,
  useClassificationFunnel,
  usePageRecommendationList,
  useSkippedPages,
  type ClassificationFunnel,
  type FunnelReason,
  type RecommendationPageRef,
  type SkippedPage,
} from "@/hooks/use-page-recommendations"
import {
  STATUS_LABELS,
  TIER_MEANING,
  humanizeCode,
  jsonFileName,
  plainReason,
  skipExplanation,
} from "@/lib/page-recommendations"
import { formatDay } from "@/lib/smart-sitemap"
import { cn } from "@/lib/utils"
import { PageJourneySheet } from "./PageJourney"
import { JsonActions } from "./RecommendationData"

const TIERS = ["T1", "T2", "T3", "T4"] as const
const CONSOLIDATE = "CONSOLIDATE_PAIR"
const PAGE_SIZE = 20
const count = (value: number) => value.toLocaleString()

type Selection = { kind: "skip" | "tier"; code: string }

function StepCard({
  number,
  title,
  last = false,
  children,
}: {
  number: number
  title: string
  last?: boolean
  children: ReactNode
}) {
  return (
    <li className={cn("relative flex gap-4", !last && "pb-6")}>
      {!last ? <span aria-hidden="true" className="absolute top-8 bottom-0 left-[13px] w-px bg-general-border" /> : null}
      <span className="relative flex size-7 shrink-0 items-center justify-center rounded-full border border-general-border bg-white text-xs font-medium text-general-foreground">
        {number}
      </span>
      <div className="min-w-0 flex-1 space-y-3 pt-0.5">
        <h3 className="text-sm font-medium text-general-foreground">{title}</h3>
        {children}
      </div>
    </li>
  )
}

function TierTile({
  label,
  meaning,
  value,
  selected,
  onSelect,
  note,
}: {
  label: string
  meaning: string
  value: number
  selected: boolean
  onSelect?: () => void
  note?: string
}) {
  const clickable = Boolean(onSelect) && value > 0
  return (
    <button
      type="button"
      disabled={!clickable}
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "flex min-h-[92px] flex-col items-start gap-1 rounded-lg border bg-white p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected ? "border-general-foreground" : "border-general-border",
        clickable ? "cursor-pointer hover:bg-general-secondary" : "cursor-default"
      )}
    >
      <span className="text-xs font-medium text-general-muted-foreground">{label}</span>
      <span className={cn("text-xl font-medium tabular-nums", value ? "text-general-foreground" : "text-general-border-three")}>
        {count(value)}
      </span>
      <span className="text-xs text-general-muted-foreground">{meaning}</span>
      {note ? <span className="text-xs text-amber-600">{note}</span> : null}
    </button>
  )
}

/** Skip reasons in the order the checks run; within a check, biggest first. */
function skipReasons(funnel: ClassificationFunnel): FunnelReason[] {
  return funnel.optimize.gates.flatMap((stage) => stage.reasons)
}

/** Why Consolidate found nothing, when one check removed almost every candidate. */
function consolidateNote(funnel: ClassificationFunnel): string | undefined {
  if (funnel.consolidate.flagged) return undefined
  const data = funnel.consolidate.gates.find((stage) => stage.key === "DATA")
  const top = data?.reasons[0]
  return top && top.count > funnel.consolidate.evaluated ? `${count(top.count)} pages: ${plainReason(top.code).toLowerCase()}` : undefined
}

function pathOf(url: string): string {
  try {
    const parsed = new URL(url)
    return `${parsed.pathname}${parsed.search}`
  } catch {
    return url
  }
}

/** What the page checker saw for a skipped page, in words. */
function checkerSaw(page: SkippedPage, code: string): string {
  if (page.outcome === null) return "Not checked yet"
  if (code === "CANONICAL_ELSEWHERE" && page.canonicalUrl) return `Canonical points to ${pathOf(page.canonicalUrl)}`
  if (page.outcome === "redirected" && page.finalUrl) return `Redirects to ${pathOf(page.finalUrl)}`
  if (page.outcome === "client_error") {
    return page.statusCode && page.statusCode < 400 ? "Redirects to a missing page" : `Returns ${page.statusCode ?? "an error"}`
  }
  if (page.outcome === "non_html") return "Not an HTML page"
  if (page.outcome === "server_error") return `Server error ${page.statusCode ?? ""}`.trim()
  if (page.outcome === "timeout" || page.outcome === "unreachable") return "Could not be reached"
  return page.statusCode === 200 ? "Live (200)" : `Returns ${page.statusCode ?? "—"}`
}

type PageRow = { key: string; page: RecommendationPageRef; cells: ReactNode[] }

/** A clickable list of pages with paging; a row opens the page's story. */
function PageTable({
  columns,
  rows,
  loading,
  failed,
  updating,
  onRetry,
  retrying,
  onOpen,
  pagination,
  onPageChange,
}: {
  columns: { label: string; align?: "right" }[]
  rows: PageRow[] | null
  loading: boolean
  failed: boolean
  updating: boolean
  onRetry: () => void
  retrying: boolean
  onOpen: (page: RecommendationPageRef) => void
  pagination: { page: number; totalPages: number; total: number } | null
  onPageChange: (page: number) => void
}) {
  if (failed && !rows) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-general-border bg-white px-4 py-2.5 text-sm">
        <span className="text-general-muted-foreground">These pages could not be loaded.</span>
        <Button variant="ghost" size="sm" onClick={onRetry} disabled={retrying}>
          {retrying ? <Loader2 className="size-4 animate-spin" /> : null}
          Try again
        </Button>
      </div>
    )
  }
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-lg border border-general-border bg-white transition-opacity" style={{ opacity: updating ? 0.6 : 1 }}>
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-xs text-general-muted-foreground">
            <tr className="h-10">
              {columns.map((column) => (
                <th key={column.label} className={cn("px-3 font-normal", column.align === "right" && "text-right")}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows && !loading
              ? rows.map((row) => (
                  <tr
                    key={row.key}
                    tabIndex={0}
                    onClick={() => onOpen(row.page)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault()
                        onOpen(row.page)
                      }
                    }}
                    className="h-11 cursor-pointer border-t border-general-border transition-colors hover:bg-general-secondary focus-visible:bg-general-secondary focus-visible:outline-none"
                  >
                    <td className="max-w-[340px] truncate px-3 text-general-foreground" title={row.page.path ?? undefined}>
                      {row.page.path ?? row.page.sitePageId}
                    </td>
                    {row.cells.map((cell, index) => (
                      <td
                        key={index}
                        className={cn(
                          "max-w-[320px] truncate px-3 text-general-muted-foreground",
                          columns[index + 1]?.align === "right" && "text-right tabular-nums text-general-foreground"
                        )}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))
              : Array.from({ length: 5 }, (_, index) => (
                  <tr key={index} className="h-11 border-t border-general-border">
                    <td colSpan={columns.length} className="px-3">
                      <Skeleton className="h-4 w-full" />
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {pagination && pagination.totalPages > 1 ? (
        <SmartSitemapPagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          pageSize={PAGE_SIZE}
          pageSizeOptions={[PAGE_SIZE]}
          onPageChange={onPageChange}
          onPageSizeChange={() => undefined}
          disabled={updating}
        />
      ) : null}
    </div>
  )
}

function SkippedPages({ businessId, code, onOpen }: { businessId: string; code: string; onOpen: (page: RecommendationPageRef) => void }) {
  const [page, setPage] = useState(1)
  const query = useSkippedPages(businessId, code, page, PAGE_SIZE)
  const data = query.data
  return (
    <PageTable
      columns={[{ label: "Page" }, { label: "What our checker saw" }, { label: "Last checked" }]}
      rows={
        data?.pages.map((item) => ({
          key: item.sitePageId,
          page: { sitePageId: item.sitePageId, path: item.path },
          cells: [checkerSaw(item, code), formatDay(item.checkedAt)],
        })) ?? null
      }
      loading={query.isPending}
      failed={query.isError}
      updating={query.isPlaceholderData}
      onRetry={() => query.refetch()}
      retrying={query.isFetching}
      onOpen={onOpen}
      pagination={data ? { page: data.pagination.page, totalPages: data.pagination.totalPages, total: data.total } : null}
      onPageChange={setPage}
    />
  )
}

function TierPages({ businessId, reason, onOpen }: { businessId: string; reason: string; onOpen: (page: RecommendationPageRef) => void }) {
  const [page, setPage] = useState(1)
  const query = usePageRecommendationList(businessId, { reason, statuses: RECOMMENDATION_STATUSES, page, limit: PAGE_SIZE })
  const list = query.data
  return (
    <PageTable
      columns={[{ label: "Page" }, { label: "Priority" }, { label: "Impressions affected", align: "right" }, { label: "Recommendation" }]}
      rows={
        list?.recommendations.map((item) => ({
          key: item.id,
          page: item.page,
          cells: [item.priority ?? "—", item.affectedImpressions?.toLocaleString() ?? "—", STATUS_LABELS[item.status]],
        })) ?? null
      }
      loading={query.isPending}
      failed={query.isError}
      updating={query.isPlaceholderData}
      onRetry={() => query.refetch()}
      retrying={query.isFetching}
      onOpen={onOpen}
      pagination={list ? { page: list.pagination.page, totalPages: list.pagination.totalPages, total: list.total } : null}
      onPageChange={setPage}
    />
  )
}

function SkipReasonList({
  reasons,
  skipped,
  selected,
  onSelect,
  renderPages,
}: {
  reasons: FunnelReason[]
  skipped: number
  selected: string | null
  onSelect: (code: string) => void
  renderPages: (code: string) => ReactNode
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-general-border">
      <ul className="divide-y divide-general-border">
        {reasons.map((reason) => {
          const open = selected === reason.code
          return (
            <li key={reason.code}>
              <button
                type="button"
                onClick={() => onSelect(reason.code)}
                aria-expanded={open}
                className={cn(
                  "flex w-full items-start gap-3 px-3 py-2.5 text-left transition-colors hover:bg-general-secondary focus-visible:bg-general-secondary focus-visible:outline-none",
                  open && "bg-general-secondary"
                )}
              >
                <ChevronDown
                  strokeWidth={1.5}
                  className={cn("mt-0.5 size-4 shrink-0 text-general-muted-foreground transition-transform", !open && "-rotate-90")}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-general-foreground">{plainReason(reason.code)}</span>
                  {skipExplanation(reason.code) ? (
                    <span className="block text-xs text-general-muted-foreground">{skipExplanation(reason.code)}</span>
                  ) : null}
                </span>
                <span className="text-sm tabular-nums text-general-foreground">{count(reason.count)}</span>
              </button>
              {open ? <div className="border-t border-general-border bg-general-secondary/40 p-3">{renderPages(reason.code)}</div> : null}
            </li>
          )
        })}
      </ul>
      <div className="flex justify-between gap-3 border-t border-general-border bg-general-secondary px-3 py-2.5 text-sm">
        <span className="pl-7 font-medium text-general-foreground">Total skipped</span>
        <span className="font-medium tabular-nums text-general-foreground">{count(skipped)}</span>
      </div>
    </div>
  )
}

/** What the latest run did with the sitemap, one step at a time; skip reasons and tiers open their pages. */
export function ClassificationSteps({ businessId, onShowRecommendations }: { businessId: string; onShowRecommendations: () => void }) {
  const query = useClassificationFunnel(businessId)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [openPage, setOpenPage] = useState<RecommendationPageRef | null>(null)
  const funnel = query.data

  if (query.isPending) return <Skeleton className="h-[520px] w-full rounded-lg" />
  if (query.isError || !funnel) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-general-border bg-white px-6 py-12 text-center">
        <p className="text-sm font-medium text-general-foreground">The latest run could not be loaded</p>
        <Button variant="outline" size="sm" className="gap-2" onClick={() => query.refetch()} disabled={query.isFetching}>
          {query.isFetching ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
          Try again
        </Button>
      </div>
    )
  }
  if (!funnel.totalPages) {
    return (
      <div className="rounded-lg border border-dashed border-general-border-three bg-white px-6 py-12 text-center">
        <p className="text-sm font-medium text-general-foreground">Not classified yet</p>
        <p className="mt-1 text-sm text-general-muted-foreground">Steps appear after the first monthly run.</p>
      </div>
    )
  }

  const skipped = funnel.totalPages - funnel.optimize.evaluated
  const reasons = skipReasons(funnel)
  const flaggedTotal = funnel.optimize.flagged + funnel.consolidate.flagged
  const recommendations = funnel.recommendations
  const open = recommendations.activeByAction.OPTIMIZE + recommendations.activeByAction.CONSOLIDATE
  const toggle = (kind: Selection["kind"], code: string) =>
    setSelection((current) => (current?.kind === kind && current.code === code ? null : { kind, code }))
  const selectedTier = selection?.kind === "tier" ? selection.code : null
  const selectedSkip = selection?.kind === "skip" ? selection.code : null

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-general-muted-foreground">
          Latest run{funnel.evaluatedAt ? ` on ${formatDay(funnel.evaluatedAt, "MMM d, yyyy")}` : ""}. Click a reason or a tier to
          see its pages, then a page to see why.
        </p>
        <JsonActions
          data={funnel}
          fileName={jsonFileName("classification-steps", businessId)}
          title="Full run data"
          description="Every count from the latest run, including each skip and miss reason."
        />
      </div>

      <section className="rounded-lg border border-general-border bg-white p-5">
        <ol>
          <StepCard number={1} title="Sitemap pages">
            <p className="text-sm text-general-muted-foreground">
              <span className="text-xl font-medium tabular-nums text-general-foreground">{count(funnel.totalPages)}</span> pages
              known for this site
            </p>
          </StepCard>

          <StepCard number={2} title="Checks">
            <p className="text-sm text-general-muted-foreground">
              <span className="font-medium text-general-foreground">{count(funnel.optimize.evaluated)}</span> pages passed every
              check (old enough, live, indexable and seen in Google), so they were evaluated.{" "}
              <span className="font-medium text-general-foreground">{count(skipped)}</span> were skipped. Checks run in the order
              below and a page stops at the first one it fails, so each page is counted once.
            </p>
            {reasons.length ? (
              <SkipReasonList
                reasons={reasons}
                skipped={skipped}
                selected={selectedSkip}
                onSelect={(code) => toggle("skip", code)}
                renderPages={(code) => <SkippedPages key={code} businessId={businessId} code={code} onOpen={setOpenPage} />}
              />
            ) : null}
          </StepCard>

          <StepCard number={3} title="Tiers">
            <p className="text-sm text-general-muted-foreground">
              <span className="font-medium text-general-foreground">{count(flaggedTotal)}</span> of the evaluated pages matched a
              tier. A page counts under its main tier.
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {TIERS.map((tier) => (
                <TierTile
                  key={tier}
                  label={tier}
                  meaning={TIER_MEANING[tier]}
                  value={funnel.optimize.flaggedByTier[tier] ?? 0}
                  selected={selectedTier === tier}
                  onSelect={() => toggle("tier", tier)}
                />
              ))}
              <TierTile
                label="Consolidate"
                meaning={TIER_MEANING[CONSOLIDATE]}
                value={funnel.consolidate.flagged}
                selected={selectedTier === CONSOLIDATE}
                onSelect={() => toggle("tier", CONSOLIDATE)}
                note={consolidateNote(funnel)}
              />
            </div>
            {selectedTier ? (
              <div className="space-y-2">
                <p className="text-xs text-general-muted-foreground">
                  {selectedTier === CONSOLIDATE ? "Consolidate" : selectedTier} · {TIER_MEANING[selectedTier]}
                </p>
                <TierPages key={selectedTier} businessId={businessId} reason={selectedTier} onOpen={setOpenPage} />
              </div>
            ) : null}
          </StepCard>

          <StepCard number={4} title="Recommendations" last>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-general-muted-foreground">
                <span className="font-medium text-general-foreground">{count(open)}</span> open: P1{" "}
                {recommendations.activeByPriority.P1}, P2 {recommendations.activeByPriority.P2}, P3{" "}
                {recommendations.activeByPriority.P3}.
                {recommendations.warnings.length
                  ? ` Setup gaps: ${recommendations.warnings.map((warning) => humanizeCode(warning.code).toLowerCase()).join(", ")}.`
                  : ""}
              </p>
              <Button variant="outline" size="sm" onClick={onShowRecommendations}>
                See all recommendations
              </Button>
            </div>
          </StepCard>
        </ol>
      </section>

      <PageJourneySheet businessId={businessId} page={openPage} onClose={() => setOpenPage(null)} />
    </div>
  )
}
