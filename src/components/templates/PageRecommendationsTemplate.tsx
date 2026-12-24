"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, ListChecks, ListOrdered, Loader2, RefreshCw } from "lucide-react"
import { PageHeader } from "@/components/molecules/PageHeader"
import { ClassificationSteps } from "@/components/organisms/page-recommendations/ClassificationSteps"
import { PageJourneySheet } from "@/components/organisms/page-recommendations/PageJourney"
import { JsonActions } from "@/components/organisms/page-recommendations/RecommendationData"
import { SmartSitemapPagination } from "@/components/organisms/smart-sitemap/SmartSitemapPagination"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useBusinessProfileById } from "@/hooks/use-business-profiles"
import {
  RECOMMENDATION_STATUSES,
  usePageRecommendationList,
  type RecommendationPageRef,
  type RecommendationStatus,
} from "@/hooks/use-page-recommendations"
import { REASON_LABELS, STATUS_LABELS, jsonFileName, mergeSummary } from "@/lib/page-recommendations"
import { formatDay } from "@/lib/smart-sitemap"

const PAGE_SIZE_OPTIONS = [20, 50, 100] as const
const DEFAULT_PAGE_SIZE = 20
const ALL = "all"
const ACTIVE = "active"
const TIER_FILTERS = ["T1", "T2", "T3", "T4", "CONSOLIDATE_PAIR"] as const

type StatusFilter = typeof ACTIVE | typeof ALL | RecommendationStatus
type PageView = "steps" | "queue"

function statusesFor(filter: StatusFilter): readonly RecommendationStatus[] | undefined {
  if (filter === ACTIVE) return undefined
  if (filter === ALL) return RECOMMENDATION_STATUSES
  return [filter]
}

function RecommendationQueue({ businessId }: { businessId: string }) {
  const [reason, setReason] = useState<string>(ALL)
  const [status, setStatus] = useState<StatusFilter>(ACTIVE)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE)
  const [openPage, setOpenPage] = useState<RecommendationPageRef | null>(null)

  const query = usePageRecommendationList(businessId, {
    reason: reason === ALL ? undefined : reason,
    statuses: statusesFor(status),
    page,
    limit: pageSize,
  })
  const list = query.data
  const updating = query.isPlaceholderData || (query.isFetching && !query.isPending)
  const filtered = reason !== ALL || status !== ACTIVE

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={reason}
            onValueChange={(value) => {
              setReason(value)
              setPage(1)
            }}
          >
            <SelectTrigger className="h-9 w-[220px] bg-white" aria-label="Tier">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All tiers</SelectItem>
              {TIER_FILTERS.map((value) => (
                <SelectItem key={value} value={value}>
                  {value === "CONSOLIDATE_PAIR" ? "Consolidate" : `${value} · ${REASON_LABELS[value]}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={status}
            onValueChange={(value) => {
              setStatus(value as StatusFilter)
              setPage(1)
            }}
          >
            <SelectTrigger className="h-9 w-[200px] bg-white" aria-label="Status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ACTIVE}>Open and in progress</SelectItem>
              <SelectItem value={ALL}>All statuses</SelectItem>
              {RECOMMENDATION_STATUSES.map((value) => (
                <SelectItem key={value} value={value}>
                  {STATUS_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {filtered ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setReason(ALL)
                setStatus(ACTIVE)
                setPage(1)
              }}
            >
              Clear filters
            </Button>
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          {updating ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-general-muted-foreground" role="status">
              <Loader2 className="size-3.5 animate-spin" />
              Updating
            </span>
          ) : null}
          {list ? (
            <JsonActions
              data={list}
              fileName={jsonFileName("page-recommendations", businessId, `page-${page}`)}
              title="Recommendations JSON"
              description="The rows on this page of results."
            />
          ) : null}
        </div>
      </div>

      {query.isError && !list ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-general-border bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-general-foreground">Recommendations could not be loaded</p>
          <Button variant="outline" size="sm" className="gap-2" onClick={() => query.refetch()} disabled={query.isFetching}>
            {query.isFetching ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
            Try again
          </Button>
        </div>
      ) : list && list.recommendations.length === 0 ? (
        <div className="rounded-lg border border-dashed border-general-border-three bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-general-foreground">
            {filtered ? "No recommendations match these filters" : "No open recommendations"}
          </p>
        </div>
      ) : (
        <>
          <div
            className="overflow-x-auto rounded-lg border border-general-border bg-white transition-opacity"
            style={{ opacity: updating ? 0.6 : 1 }}
          >
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-left text-xs text-general-muted-foreground">
                <tr className="h-10">
                  <th className="px-3 font-normal">Page</th>
                  <th className="px-3 font-normal">Tier</th>
                  <th className="px-3 font-normal">Priority</th>
                  <th className="px-3 text-right font-normal">Impressions affected</th>
                  <th className="px-3 font-normal">Status</th>
                  <th className="px-3 font-normal">Detected</th>
                </tr>
              </thead>
              <tbody>
                {list
                  ? list.recommendations.map((item) => (
                      <tr
                        key={item.id}
                        tabIndex={0}
                        onClick={() => setOpenPage(item.page)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault()
                            setOpenPage(item.page)
                          }
                        }}
                        className="h-11 cursor-pointer border-t border-general-border transition-colors hover:bg-general-secondary focus-visible:bg-general-secondary focus-visible:outline-none"
                      >
                        <td className="max-w-[340px] truncate px-3 py-2 text-general-foreground" title={item.page.path ?? undefined}>
                          {item.page.path ?? item.page.sitePageId}
                          {item.action === "CONSOLIDATE" && item.sources.length ? (
                            <span className="block truncate text-xs text-general-muted-foreground">
                              {mergeSummary(item.sources.length)}
                            </span>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap px-3">
                          {item.action === "CONSOLIDATE" ? "Consolidate" : `${item.reason} · ${REASON_LABELS[item.reason] ?? ""}`}
                        </td>
                        <td className="px-3">{item.priority ?? "—"}</td>
                        <td className="px-3 text-right tabular-nums">{item.affectedImpressions?.toLocaleString() ?? "—"}</td>
                        <td className="whitespace-nowrap px-3 text-general-muted-foreground">
                          {STATUS_LABELS[item.status]}
                          {item.approvalStatus === "PENDING" ? " · needs approval" : ""}
                        </td>
                        <td className="whitespace-nowrap px-3 text-general-muted-foreground">{formatDay(item.detectedAt)}</td>
                      </tr>
                    ))
                  : Array.from({ length: 8 }, (_, index) => (
                      <tr key={index} className="h-11 border-t border-general-border">
                        <td colSpan={6} className="px-3">
                          <Skeleton className="h-4 w-full" />
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
          {list && list.pagination.totalPages > 0 ? (
            <SmartSitemapPagination
              page={list.pagination.page}
              totalPages={list.pagination.totalPages}
              total={list.total}
              pageSize={pageSize}
              pageSizeOptions={PAGE_SIZE_OPTIONS}
              onPageChange={setPage}
              onPageSizeChange={(next) => {
                setPageSize(next)
                setPage(1)
              }}
              disabled={updating}
            />
          ) : null}
        </>
      )}

      <PageJourneySheet businessId={businessId} page={openPage} onClose={() => setOpenPage(null)} />
    </div>
  )
}

/** What classification did with the sitemap, and the recommendations it produced. */
export function PageRecommendationsTemplate({ businessId }: { businessId: string }) {
  const { profileData } = useBusinessProfileById(businessId)
  const businessName = profileData?.Name || profileData?.DisplayName || "Business"
  const [view, setView] = useState<PageView>("steps")
  const sitemapHref = `/business/${businessId}/analytics/pages`

  const breadcrumbs = [
    { label: "Home", href: "/" },
    { label: businessName },
    { label: "Analytics", href: `/business/${businessId}/analytics` },
    { label: "Sitemap", href: sitemapHref },
    { label: "Recommendations" },
  ]

  return (
    <div className="flex min-h-screen flex-col bg-general-primary-foreground">
      <PageHeader breadcrumbs={breadcrumbs} />
      <main className="w-full max-w-[1224px] flex-1 space-y-4 px-5 py-6 md:px-7">
        <div className="space-y-1.5">
          <Link
            href={sitemapHref}
            className="inline-flex items-center gap-1.5 text-xs text-general-muted-foreground transition-colors hover:text-general-foreground"
          >
            <ArrowLeft className="size-3.5" />
            All pages
          </Link>
          <h1 className="text-xl font-medium text-general-foreground">Page recommendations</h1>
          <p className="max-w-2xl text-sm text-general-muted-foreground">
            How the sitemap was checked, which pages matched a tier, and what writers are asked to do.
          </p>
        </div>

        <Tabs value={view} onValueChange={(value) => setView(value as PageView)}>
          <TabsList className="h-9 rounded-lg p-0.5">
            <TabsTrigger value="steps" className="h-8 rounded-[6px] px-3">
              <ListOrdered strokeWidth={1.5} />
              Steps
            </TabsTrigger>
            <TabsTrigger value="queue" className="h-8 rounded-[6px] px-3">
              <ListChecks strokeWidth={1.5} />
              Recommendations
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {view === "steps" ? (
          <ClassificationSteps businessId={businessId} onShowRecommendations={() => setView("queue")} />
        ) : (
          <RecommendationQueue businessId={businessId} />
        )}
      </main>
    </div>
  )
}
