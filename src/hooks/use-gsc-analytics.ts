import { useQuery } from "@tanstack/react-query"
import { api } from "@/hooks/use-api"
import { resolveGatedLoading, useGoogleDataGate } from "@/hooks/use-business-connections"
import { useMemo, useState, useCallback, useEffect } from "react"
import { formatComparisonDates, getAnalyticsChange, type AnalyticsComparisonMode } from "@/utils/analytics-comparison"
import { calculateTrend } from "@/utils/gsc-deepdive-utils"
import type { DeepdiveApiFilter } from "@/hooks/use-organic-deepdive-filters"
import { eachDayOfInterval, format, isValid, parseISO } from "date-fns"
import type { AnalyticsChartRange } from "@/utils/analytics-chart-grouping"
import type { TimePeriodValue } from "@/utils/analytics-period"
import type { ContentGroupFilterSource } from "@/utils/custom-content-groups"

export { TIME_PERIODS } from "@/utils/analytics-period"
export type { TimePeriodValue }
export type TableFilterType = "popular" | "growing" | "decaying"
export type SortColumn = "impressions" | "clicks" | "sessions" | "goals"
export type SortDirection = "asc" | "desc"

interface TrendDetail {
  Total: string
  Diff?: string
  Trend: "up" | "down"
}

export interface GSCTrendData {
  Clk: TrendDetail
  Imp: TrendDetail
  sessions?: TrendDetail
  goals?: TrendDetail
}

export interface GSCChartDataPoint {
  date: string
  dateKey?: string
  impressions: number
  clicks: number
  sessions?: number
  goals?: number
  gscAvailable?: boolean
  ga4Available?: boolean
}

export interface GSCFunnelData {
  impressions: { Value: number; Percentage: string }
  clicks: { Value: number; Percentage: string }
  cnv: { Value: number; Percentage?: string }
}

export interface ChartLegendItem {
  key: string
  icon: React.ReactNode
  value: string
  change?: number | null
  comparisonDates?: string
  checked?: boolean
}

export interface FunnelChartItem {
  label: string
  value: number
  percentage?: string
}

interface MetricCell {
  value: string | number
  change?: number | null
  rawValue?: number
  previousValue?: number
  comparisonDates?: string
}

export interface GSCTableDataFormatted {
  key: string
  rawKey?: string
  source?: ContentGroupFilterSource
  impressions: MetricCell
  clicks: MetricCell
  sessions?: MetricCell
  goals?: MetricCell
}

interface V2Ranges {
  currentStart: string
  currentEnd: string
  previousStart: string
  previousEnd: string
}

export interface V2Response<T = any> {
  success: boolean
  data: {
    ranges: V2Ranges
    dataThrough?: string | null
    previousAvailable?: boolean
    current: T[]
    previous: T[]
  }
}

type V2Data<T = any> = V2Response<T>["data"]

interface GscBulkResponse {
  success: boolean
  data: {
    date?: V2Data<GscMetricRow>
    content_group?: V2Data<GscMetricRow>
    page?: V2Data<GscMetricRow>
    query?: V2Data<GscMetricRow>
  }
}

interface GscMetricRow {
  keys?: string[]
  group?: string
  displayName?: string
  source?: ContentGroupFilterSource
  impressions?: number
  clicks?: number
}

interface Ga4MetricRow {
  keys?: string[]
  source?: ContentGroupFilterSource
  sessions?: number
  keyEvents?: number
}

interface MergedMetric {
  current: number
  previous: number | null
  available: boolean
  change?: number | null
}

interface MergedRow {
  key: string
  rawKey?: string
  source?: ContentGroupFilterSource
  impressions: MergedMetric
  clicks: MergedMetric
  sessions: MergedMetric
  goals: MergedMetric
}

interface AggregatedGscRow {
  key: string
  impressions: number
  clicks: number
  bestScore: number
  source?: ContentGroupFilterSource
}

interface AggregatedGa4Row {
  key: string
  sessions: number
  keyEvents: number
  bestScore: number
  source?: ContentGroupFilterSource
}

function parseDateSafe(value?: string | null): Date | null {
  if (!value) return null
  const parsed = parseISO(value)
  return isValid(parsed) ? parsed : null
}

export interface GSCAnalyticsLoadingState {
  chart: boolean
  funnel: boolean
  contentGroups: boolean
  topPages: boolean
  topQueries: boolean
}

function asNumber(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

function formatNumber(value: number | string): string {
  if (typeof value === "string") {
    if (/[KMkm]$/.test(value.trim())) {
      return value
    }

    const cleanValue = value.replace(/,/g, "")
    const num = parseFloat(cleanValue)
    if (isNaN(num)) return "0"
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`
    return num.toLocaleString()
  }

  if (!Number.isFinite(value)) return "0"
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`
  return value.toLocaleString()
}

function formatDate(dateString: string): string {
  if (!dateString) return ""
  const parsed = parseDateSafe(dateString)
  return parsed ? format(parsed, "MMM d") : dateString
}

function normalizeDateKey(value: string): string | null {
  const trimmed = String(value || "").trim()
  if (!trimmed) return null

  const dashed = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)
  if (dashed) return `${dashed[1]}-${dashed[2]}-${dashed[3]}`

  const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(trimmed)
  if (compact) return `${compact[1]}-${compact[2]}-${compact[3]}`

  return null
}

function normalizeContentGroupKey(value: string): string | null {
  const raw = String(value || "").trim()
  if (!raw) return null

  let normalized = raw
  if (!normalized.startsWith("/")) {
    normalized = `/${normalized}`
  }

  normalized = normalized.replace(/\/+$/g, "")
  normalized = normalized.replace(/\/+/g, "/")
  if (!normalized) return "/"
  return normalized.toLowerCase()
}

function normalizePageKey(value: string): string | null {
  let raw = String(value || "").trim()
  if (!raw) return null

  if (raw.startsWith("sc-domain:")) {
    raw = raw.slice("sc-domain:".length)
  }

  const hashIndex = raw.indexOf("#")
  if (hashIndex >= 0) {
    raw = raw.slice(0, hashIndex)
  }

  if (!raw) return "/"

  let withoutOrigin = raw
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(withoutOrigin)) {
    withoutOrigin = withoutOrigin.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, "")
  } else if (withoutOrigin.startsWith("//")) {
    withoutOrigin = withoutOrigin.replace(/^\/\/[^/]*/, "")
  } else if (!withoutOrigin.startsWith("/") && !withoutOrigin.startsWith("?")) {
    const splitIndex = withoutOrigin.search(/[/?]/)
    const hostCandidate = splitIndex >= 0 ? withoutOrigin.slice(0, splitIndex) : withoutOrigin
    if (/^(localhost(:\d+)?|[^/?]+\.[^/?]+(:\d+)?)$/i.test(hostCandidate)) {
      withoutOrigin = splitIndex >= 0 ? withoutOrigin.slice(splitIndex) : "/"
    }
  }

  if (!withoutOrigin) return "/"
  if (withoutOrigin.startsWith("?")) {
    withoutOrigin = `/${withoutOrigin}`
  } else if (!withoutOrigin.startsWith("/")) {
    withoutOrigin = `/${withoutOrigin}`
  }

  const queryIndex = withoutOrigin.indexOf("?")
  const pathPart = queryIndex >= 0 ? withoutOrigin.slice(0, queryIndex) : withoutOrigin
  const queryPart = queryIndex >= 0 ? withoutOrigin.slice(queryIndex + 1) : null

  let normalizedPath = pathPart.replace(/\/+/g, "/")
  if (!normalizedPath.startsWith("/")) {
    normalizedPath = `/${normalizedPath}`
  }
  if (normalizedPath.length > 1) {
    normalizedPath = normalizedPath.replace(/\/+$/g, "")
  }
  if (!normalizedPath) normalizedPath = "/"

  const normalized = queryPart === null
    ? normalizedPath
    : `${normalizedPath}?${queryPart}`

  return normalized.toLowerCase()
}

function getSignedChange(current: number, previous: number | null, mode?: AnalyticsComparisonMode) {
  if (mode || previous === null) return getAnalyticsChange(current, previous)
  const trend = calculateTrend(current, previous)
  if (trend.isInfinity) {
    return current > 0 ? Infinity : 0
  }

  if (trend.trend === "down") return -trend.value
  if (trend.trend === "up") return trend.value
  return 0
}

function toTrendDetail(current: number, previous: number | null, mode?: AnalyticsComparisonMode): TrendDetail {
  const signedChange = getSignedChange(current, previous, mode)
  const absValue = signedChange == null ? undefined : Number.isFinite(signedChange) ? Math.abs(signedChange) : "∞"

  return {
    Total: formatNumber(current),
    Diff: absValue === undefined ? undefined : `${absValue}%`,
    Trend: (signedChange ?? 0) < 0 ? "down" : "up",
  }
}

function percentage(part: number, whole: number): string {
  if (whole <= 0) return "0%"
  return `${((part / whole) * 100).toFixed(1)}%`
}

function toMetricCell(metric: MergedMetric, comparisonDates?: string): MetricCell {
  if (!metric.available) {
    return { value: "—" }
  }

  return {
    value: formatNumber(metric.current),
    change: metric.change,
    rawValue: metric.current,
    previousValue: metric.previous ?? undefined,
    comparisonDates,
  }
}

function includeByFilter(row: MergedRow, filter: TableFilterType, includeGa4: boolean): boolean {
  if (filter === "popular") return true

  const changes = [
    row.impressions.change,
    row.clicks.change,
    ...(includeGa4 ? [row.sessions.change, row.goals.change] : []),
  ].filter((value): value is number => value != null)

  if (filter === "growing") return changes.some((value) => value > 0)
  return changes.some((value) => value < 0)
}

function compareBySort(
  a: MergedRow,
  b: MergedRow,
  sort: { column: SortColumn; direction: SortDirection },
  filter: TableFilterType
): number {
  const pick = (row: MergedRow): number | null => {
    const metric = row[sort.column]
    if (!metric?.available) return null
    if (filter === "popular") return metric.current
    return metric.previous === null ? null : metric.current - metric.previous
  }

  const aVal = pick(a)
  const bVal = pick(b)

  if (aVal === null && bVal === null) return 0
  if (aVal === null) return 1
  if (bVal === null) return -1
  if (aVal === bVal) return 0

  if (sort.direction === "desc") {
    return aVal > bVal ? -1 : 1
  }

  return aVal < bVal ? -1 : 1
}

function getDefaultSortDirectionForFilter(filter: TableFilterType): SortDirection | null {
  if (filter === "growing") return "desc"
  if (filter === "decaying") return "asc"
  return null
}

function buildMap<T>(rows: T[], getKey: (row: T) => string | null, getDisplay: (row: T) => string): Map<string, { key: string; row: T }> {
  const map = new Map<string, { key: string; row: T }>()

  for (const row of rows || []) {
    const normalizedKey = getKey(row)
    if (!normalizedKey) continue

    const displayKey = getDisplay(row)
    const existing = map.get(normalizedKey)

    if (!existing) {
      map.set(normalizedKey, { key: displayKey, row })
      continue
    }

    if ((displayKey || "").length > (existing.key || "").length) {
      existing.key = displayKey
    }
  }

  return map
}

function aggregateGscRows(
  rows: GscMetricRow[],
  keyNormalizer: (row: GscMetricRow, value: string) => string | null,
  displayResolver: (row: GscMetricRow) => string
): Map<string, AggregatedGscRow> {
  const map = new Map<string, AggregatedGscRow>()

  for (const row of rows || []) {
    const displayKey = displayResolver(row)
    const normalizedKey = keyNormalizer(row, displayKey)
    if (!normalizedKey) continue

    const impressions = asNumber(row.impressions)
    const clicks = asNumber(row.clicks)
    const score = impressions + clicks
    const existing = map.get(normalizedKey)

    if (!existing) {
      map.set(normalizedKey, {
        key: displayKey,
        impressions,
        clicks,
        bestScore: score,
        source: row.source,
      })
      continue
    }

    existing.impressions += impressions
    existing.clicks += clicks

    if (score > existing.bestScore && displayKey) {
      existing.key = displayKey
      existing.bestScore = score
    }
    if (!existing.source && row.source) {
      existing.source = row.source
    }
  }

  return map
}

function aggregateGa4Rows(
  rows: Ga4MetricRow[],
  keyNormalizer: (row: Ga4MetricRow, value: string) => string | null,
  displayResolver: (row: Ga4MetricRow) => string
): Map<string, AggregatedGa4Row> {
  const map = new Map<string, AggregatedGa4Row>()

  for (const row of rows || []) {
    const displayKey = displayResolver(row)
    const normalizedKey = keyNormalizer(row, displayKey)
    if (!normalizedKey) continue

    const sessions = asNumber(row.sessions)
    const keyEvents = asNumber(row.keyEvents)
    const score = sessions + keyEvents
    const existing = map.get(normalizedKey)

    if (!existing) {
      map.set(normalizedKey, {
        key: displayKey,
        sessions,
        keyEvents,
        bestScore: score,
        source: row.source,
      })
      continue
    }

    existing.sessions += sessions
    existing.keyEvents += keyEvents

    if (score > existing.bestScore && displayKey) {
      existing.key = displayKey
      existing.bestScore = score
    }
    if (!existing.source && row.source) {
      existing.source = row.source
    }
  }

  return map
}

function buildMergedRows({
  gscCurrent,
  gscPrevious,
  ga4Current,
  ga4Previous,
  ga4SourceAvailable,
  comparisonMode,
  keyNormalizer,
  rawKeyResolver,
  sourceResolver,
  gscDisplayResolver,
  ga4DisplayResolver,
}: {
  gscCurrent: GscMetricRow[]
  gscPrevious: GscMetricRow[]
  ga4Current: Ga4MetricRow[]
  ga4Previous: Ga4MetricRow[]
  ga4SourceAvailable: boolean
  comparisonMode?: AnalyticsComparisonMode
  keyNormalizer: (row: GscMetricRow | Ga4MetricRow, value: string) => string | null
  rawKeyResolver?: (row: GscMetricRow | Ga4MetricRow, displayValue: string) => string
  sourceResolver?: (row: GscMetricRow | Ga4MetricRow) => ContentGroupFilterSource | undefined
  gscDisplayResolver: (row: GscMetricRow) => string
  ga4DisplayResolver: (row: Ga4MetricRow) => string
}): MergedRow[] {
  const gscCurrentMap = aggregateGscRows(gscCurrent, keyNormalizer, gscDisplayResolver)
  const gscPreviousMap = aggregateGscRows(gscPrevious, keyNormalizer, gscDisplayResolver)
  const ga4CurrentMap = aggregateGa4Rows(ga4Current, keyNormalizer, ga4DisplayResolver)
  const ga4PreviousMap = aggregateGa4Rows(ga4Previous, keyNormalizer, ga4DisplayResolver)

  const keys = new Set<string>([
    ...Array.from(gscCurrentMap.keys()),
    ...Array.from(ga4CurrentMap.keys()),
  ])

  const rows: MergedRow[] = []

  for (const key of keys) {
    const gscCurrentRow = gscCurrentMap.get(key)
    const gscPreviousRow = gscPreviousMap.get(key)
    const ga4CurrentRow = ga4CurrentMap.get(key)
    const ga4PreviousRow = ga4PreviousMap.get(key)

    const gscAvailable = !!gscCurrentMap.get(key) || !!gscPreviousMap.get(key)
    const ga4Available = ga4SourceAvailable
    const displayKey = gscCurrentMap.get(key)?.key || ga4CurrentMap.get(key)?.key || key
    const metadataRow =
      (gscCurrentRow || gscPreviousRow || ga4CurrentRow || ga4PreviousRow || {}) as
        | GscMetricRow
        | Ga4MetricRow

    const impressionsCurrent = asNumber(gscCurrentRow?.impressions)
    const gscComparable = !comparisonMode || Boolean(gscCurrentRow && gscPreviousRow)
    const ga4Comparable = !comparisonMode || Boolean(ga4CurrentRow && ga4PreviousRow)
    const impressionsPrevious = gscComparable ? asNumber(gscPreviousRow?.impressions) : null
    const clicksCurrent = asNumber(gscCurrentRow?.clicks)
    const clicksPrevious = gscComparable ? asNumber(gscPreviousRow?.clicks) : null

    const sessionsCurrent = asNumber(ga4CurrentRow?.sessions)
    const sessionsPrevious = ga4Comparable ? asNumber(ga4PreviousRow?.sessions) : null
    const goalsCurrent = asNumber(ga4CurrentRow?.keyEvents)
    const goalsPrevious = ga4Comparable ? asNumber(ga4PreviousRow?.keyEvents) : null

    rows.push({
      key: displayKey,
      rawKey: rawKeyResolver?.(metadataRow, displayKey),
      source: sourceResolver?.(metadataRow),
      impressions: {
        current: impressionsCurrent,
        previous: impressionsPrevious,
        available: gscAvailable,
        change: gscAvailable ? getSignedChange(impressionsCurrent, impressionsPrevious, comparisonMode) : undefined,
      },
      clicks: {
        current: clicksCurrent,
        previous: clicksPrevious,
        available: gscAvailable,
        change: gscAvailable ? getSignedChange(clicksCurrent, clicksPrevious, comparisonMode) : undefined,
      },
      sessions: {
        current: sessionsCurrent,
        previous: sessionsPrevious,
        available: ga4Available,
        change: ga4Available ? getSignedChange(sessionsCurrent, sessionsPrevious, comparisonMode) : undefined,
      },
      goals: {
        current: goalsCurrent,
        previous: goalsPrevious,
        available: ga4Available,
        change: ga4Available ? getSignedChange(goalsCurrent, goalsPrevious, comparisonMode) : undefined,
      },
    })
  }

  return rows
}

function buildGscOnlyRows(
  current: GscMetricRow[],
  previous: GscMetricRow[],
  comparisonMode?: AnalyticsComparisonMode,
): MergedRow[] {
  const currentMap = buildMap(
    current,
    (row) => (row.keys?.[0] || "").trim().toLowerCase(),
    (row) => row.keys?.[0] || ""
  )
  const previousMap = buildMap(
    previous,
    (row) => (row.keys?.[0] || "").trim().toLowerCase(),
    (row) => row.keys?.[0] || ""
  )

  return Array.from(currentMap.entries()).map(([key, currentEntry]) => {
    const previousRow = previousMap.get(key)?.row

    const impressionsCurrent = asNumber(currentEntry.row.impressions)
    const impressionsPrevious = comparisonMode && !previousRow ? null : asNumber(previousRow?.impressions)
    const clicksCurrent = asNumber(currentEntry.row.clicks)
    const clicksPrevious = comparisonMode && !previousRow ? null : asNumber(previousRow?.clicks)

    return {
      key: currentEntry.key,
      rawKey: currentEntry.key,
      impressions: {
        current: impressionsCurrent,
        previous: impressionsPrevious,
        available: true,
        change: getSignedChange(impressionsCurrent, impressionsPrevious, comparisonMode),
      },
      clicks: {
        current: clicksCurrent,
        previous: clicksPrevious,
        available: true,
        change: getSignedChange(clicksCurrent, clicksPrevious, comparisonMode),
      },
      sessions: { current: 0, previous: 0, available: false },
      goals: { current: 0, previous: 0, available: false },
    }
  })
}

function extractDateMap(rows: Array<GscMetricRow | Ga4MetricRow>, metric: "impressions" | "clicks" | "sessions" | "keyEvents"): Map<string, number> {
  const map = new Map<string, number>()

  for (const row of rows || []) {
    const rawKey = row.keys?.[0] || ""
    const dateKey = normalizeDateKey(rawKey)
    if (!dateKey) continue

    const value = metric === "keyEvents"
      ? asNumber((row as Ga4MetricRow).keyEvents)
      : metric === "sessions"
        ? asNumber((row as Ga4MetricRow).sessions)
        : asNumber((row as GscMetricRow)[metric])

    map.set(dateKey, value)
  }

  return map
}

function buildDailyChartSeries({
  impressionsMap,
  clicksMap,
  sessionsMap,
  goalsMap,
  gscDataThrough,
  ga4DataThrough,
  start,
  end,
}: {
  impressionsMap: Map<string, number>
  clicksMap: Map<string, number>
  sessionsMap: Map<string, number>
  goalsMap: Map<string, number>
  gscDataThrough?: string | null
  ga4DataThrough?: string | null
  start?: string
  end?: string
}): GSCChartDataPoint[] {
  const parsedStart = parseDateSafe(start)
  const parsedEnd = parseDateSafe(end)

  if (parsedStart && parsedEnd) {
    return eachDayOfInterval({ start: parsedStart, end: parsedEnd }).map((date) => {
      const dateKey = format(date, "yyyy-MM-dd")

      return {
        date: formatDate(dateKey),
        dateKey,
        impressions: impressionsMap.get(dateKey) ?? 0,
        clicks: clicksMap.get(dateKey) ?? 0,
        sessions: sessionsMap.get(dateKey) ?? 0,
        goals: goalsMap.get(dateKey) ?? 0,
        gscAvailable:
          gscDataThrough === undefined || Boolean(gscDataThrough && dateKey <= gscDataThrough),
        ga4Available:
          ga4DataThrough === undefined || Boolean(ga4DataThrough && dateKey <= ga4DataThrough),
      }
    })
  }

  const keys = Array.from(new Set<string>([
    ...Array.from(impressionsMap.keys()),
    ...Array.from(clicksMap.keys()),
    ...Array.from(sessionsMap.keys()),
    ...Array.from(goalsMap.keys()),
  ])).sort((a, b) => a.localeCompare(b))

  return keys.map((dateKey) => ({
    date: formatDate(dateKey),
    dateKey,
    impressions: impressionsMap.get(dateKey) ?? 0,
    clicks: clicksMap.get(dateKey) ?? 0,
    sessions: sessionsMap.get(dateKey) ?? 0,
    goals: goalsMap.get(dateKey) ?? 0,
    gscAvailable: true,
    ga4Available: true,
  }))
}

export function buildEmptyV2Response<T = any>(): V2Response<T> {
  return {
    success: true,
    data: {
      ranges: {
        currentStart: "",
        currentEnd: "",
        previousStart: "",
        previousEnd: "",
      },
      current: [],
      previous: [],
    },
  }
}

function buildBasePayload(period: TimePeriodValue, website: string, filters: DeepdiveApiFilter[]) {
  return {
    period,
    site_url: website,
    ...(filters.length > 0 ? { filters } : {}),
  }
}

function hasQueryFilter(filters: DeepdiveApiFilter[]): boolean {
  return filters.some((filter) => String(filter.dimension || "").toLowerCase() === "query")
}

function toV2Response<T>(data?: V2Data<T>): V2Response<T> {
  return data ? { success: true, data } : buildEmptyV2Response<T>()
}

export type GA4TrafficScope = "all" | "organic"

export function useGSCAnalytics(
  businessUniqueId: string | null,
  website: string | null,
  period: TimePeriodValue = "3 months",
  filters: DeepdiveApiFilter[] = [],
  ga4TrafficScope: GA4TrafficScope = "organic",
  comparisonMode?: AnalyticsComparisonMode,
  loadMovingAverageHistory = false,
) {
  const [contentGroupsFilter, setContentGroupsFilter] = useState<TableFilterType>("popular")
  const [topPagesFilter, setTopPagesFilter] = useState<TableFilterType>("popular")
  const [topQueriesFilter, setTopQueriesFilter] = useState<TableFilterType>("popular")

  const defaultSortColumn: SortColumn = ga4TrafficScope === "all" ? "sessions" : "impressions"
  const [contentGroupsSort, setContentGroupsSort] = useState<{ column: SortColumn; direction: SortDirection }>({ column: defaultSortColumn, direction: "desc" })
  const [topPagesSort, setTopPagesSort] = useState<{ column: SortColumn; direction: SortDirection }>({ column: defaultSortColumn, direction: "desc" })
  const [topQueriesSort, setTopQueriesSort] = useState<{ column: SortColumn; direction: SortDirection }>({ column: "impressions", direction: "desc" })

  useEffect(() => {
    if (ga4TrafficScope === "all") {
      setContentGroupsSort({ column: "sessions", direction: "desc" })
      setTopPagesSort({ column: "sessions", direction: "desc" })
    } else {
      setContentGroupsSort({ column: "impressions", direction: "desc" })
      setTopPagesSort({ column: "impressions", direction: "desc" })
    }
    setTopQueriesSort({ column: "impressions", direction: "desc" })
  }, [ga4TrafficScope])

  const gscGate = useGoogleDataGate(businessUniqueId, "gsc")
  const ga4Gate = useGoogleDataGate(businessUniqueId, "ga4")

  const filtersQueryKey = useMemo(() => JSON.stringify(filters ?? []), [filters])
  const enabled = gscGate.enabled && Boolean(businessUniqueId && website)
  const queryFilterActive = useMemo(() => hasQueryFilter(filters), [filters])
  const ga4Enabled =
    ga4Gate.enabled && Boolean(businessUniqueId && website) && !queryFilterActive
  const basePayload = useMemo(
    () =>
      website
        ? {
            ...buildBasePayload(period, website, filters),
            comparisonMode,
            businessUniqueId: businessUniqueId || undefined,
          }
        : null,
    [businessUniqueId, filters, period, website, comparisonMode]
  )

  const gscBulkQuery = useQuery<GscBulkResponse>({
    queryKey: ["gsc-bulk", "source-data-through-v1", businessUniqueId, website, period, filtersQueryKey, comparisonMode],
    queryFn: async () => {
      if (!basePayload) {
        throw new Error("Missing business ID or website")
      }

      try {
        return await api.post<GscBulkResponse>("/analytics/gsc/analytics-v2/bulk", "node", {
          ...basePayload,
          dimensions: [
            { dimension: "date" },
            { dimension: "content_group", limit: 200 },
            { dimension: "page", limit: 500 },
            { dimension: "query", limit: 200 },
          ],
        })
      } catch {
        const [date, contentGroup, page, query] = await Promise.all([
          api.post<V2Response<GscMetricRow>>("/analytics/gsc/analytics-v2", "node", {
            ...basePayload,
            dimension: "date",
          }),
          api.post<V2Response<GscMetricRow>>("/analytics/gsc/analytics-v2", "node", {
            ...basePayload,
            dimension: "content_group",
            limit: 200,
          }),
          api.post<V2Response<GscMetricRow>>("/analytics/gsc/analytics-v2", "node", {
            ...basePayload,
            dimension: "page",
            limit: 500,
          }),
          api.post<V2Response<GscMetricRow>>("/analytics/gsc/analytics-v2", "node", {
            ...basePayload,
            dimension: "query",
            limit: 200,
          }),
        ])

        return {
          success: true,
          data: {
            date: date.data,
            content_group: contentGroup.data,
            page: page.data,
            query: query.data,
          },
        }
      }
    },
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  })

  const ga4DateQuery = useQuery<V2Response<Ga4MetricRow>>({
    queryKey: ["ga4-date", "source-data-through-v1", ga4TrafficScope, businessUniqueId, website, period, filtersQueryKey, comparisonMode],
    queryFn: async () => {
      if (!basePayload) {
        throw new Error("Missing business ID or website")
      }

      try {
        return await api.post<V2Response<Ga4MetricRow>>("/analytics/ga4/analytics-v2", "node", {
          ...basePayload,
          dimension: "date",
          traffic_scope: ga4TrafficScope,
        })
      } catch {
        return buildEmptyV2Response<Ga4MetricRow>()
      }
    },
    enabled: ga4Enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  })

  const ga4ContentGroupsQuery = useQuery<V2Response<Ga4MetricRow>>({
    queryKey: ["ga4-content-groups", ga4TrafficScope, businessUniqueId, website, period, filtersQueryKey, comparisonMode],
    queryFn: async () => {
      if (!basePayload) {
        throw new Error("Missing business ID or website")
      }

      try {
        return await api.post<V2Response<Ga4MetricRow>>("/analytics/ga4/analytics-v2", "node", {
          ...basePayload,
          dimension: "content_group",
          limit: 200,
          traffic_scope: ga4TrafficScope,
        })
      } catch {
        return buildEmptyV2Response<Ga4MetricRow>()
      }
    },
    enabled: ga4Enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  })

  const ga4TopPagesQuery = useQuery<V2Response<Ga4MetricRow>>({
    queryKey: ["ga4-top-pages", ga4TrafficScope, businessUniqueId, website, period, filtersQueryKey, comparisonMode],
    queryFn: async () => {
      if (!basePayload) {
        throw new Error("Missing business ID or website")
      }

      try {
        return await api.post<V2Response<Ga4MetricRow>>("/analytics/ga4/analytics-v2", "node", {
          ...basePayload,
          dimension: "page",
          limit: 500,
          traffic_scope: ga4TrafficScope,
        })
      } catch {
        return buildEmptyV2Response<Ga4MetricRow>()
      }
    },
    enabled: ga4Enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  })

  const gscDateData = toV2Response<GscMetricRow>(gscBulkQuery.data?.data.date)
  const gscContentData = toV2Response<GscMetricRow>(gscBulkQuery.data?.data.content_group)
  const gscPagesData = toV2Response<GscMetricRow>(gscBulkQuery.data?.data.page)
  const gscQueriesData = toV2Response<GscMetricRow>(gscBulkQuery.data?.data.query)

  const ga4DateData = ga4DateQuery.data ?? buildEmptyV2Response<Ga4MetricRow>()
  const ga4ContentData = ga4ContentGroupsQuery.data ?? buildEmptyV2Response<Ga4MetricRow>()
  const ga4PagesData = ga4TopPagesQuery.data ?? buildEmptyV2Response<Ga4MetricRow>()

  const chartRanges = useMemo<AnalyticsChartRange>(() => {
    const gscRanges = gscDateData.data.ranges
    const ga4Ranges = ga4DateData.data.ranges

    return {
      currentStart: gscRanges.currentStart || ga4Ranges.currentStart || "",
      currentEnd: gscRanges.currentEnd || ga4Ranges.currentEnd || "",
      previousStart: gscRanges.previousStart || ga4Ranges.previousStart || "",
      previousEnd: gscRanges.previousEnd || ga4Ranges.previousEnd || "",
    }
  }, [ga4DateData.data.ranges, gscDateData.data.ranges])

  const comparisonDates = comparisonMode ? formatComparisonDates(chartRanges) : undefined
  const gscPreviousAvailable = gscDateData.data.previousAvailable ?? gscDateData.data.previous.length > 0
  const ga4PreviousAvailable = ga4DateData.data.previousAvailable ?? ga4DateData.data.previous.length > 0

  const rawCurrentChartData = useMemo<GSCChartDataPoint[]>(() => {
    const gscImpressionsMap = extractDateMap(gscDateData.data.current, "impressions")
    const gscClicksMap = extractDateMap(gscDateData.data.current, "clicks")
    const ga4SessionsMap = extractDateMap(ga4DateData.data.current, "sessions")
    const ga4GoalsMap = extractDateMap(ga4DateData.data.current, "keyEvents")

    return buildDailyChartSeries({
      impressionsMap: gscImpressionsMap,
      clicksMap: gscClicksMap,
      sessionsMap: ga4SessionsMap,
      goalsMap: ga4GoalsMap,
      gscDataThrough: gscDateData.data.dataThrough,
      ga4DataThrough: ga4DateData.data.dataThrough,
      start: chartRanges.currentStart,
      end: chartRanges.currentEnd,
    })
  }, [chartRanges.currentEnd, chartRanges.currentStart, ga4DateData.data.current, ga4DateData.data.dataThrough, gscDateData.data.current, gscDateData.data.dataThrough])

  const adjacentHistoryQuery = useQuery({
    queryKey: ["analytics-moving-average-history", businessUniqueId, website, period, filtersQueryKey, ga4TrafficScope, enabled, ga4Enabled],
    queryFn: async () => {
      if (!basePayload) return null
      const payload = { ...basePayload, comparisonMode: "previous_period", dimension: "date" }
      const [gsc, ga4] = await Promise.all([
        enabled
          ? api.post<V2Response<GscMetricRow>>("/analytics/gsc/analytics-v2", "node", payload)
          : null,
        ga4Enabled
          ? api.post<V2Response<Ga4MetricRow>>("/analytics/ga4/analytics-v2", "node", { ...payload, traffic_scope: ga4TrafficScope })
          : null,
      ])
      return { gsc: gsc?.data, ga4: ga4?.data }
    },
    enabled: loadMovingAverageHistory && comparisonMode === "year_over_year" && (enabled || ga4Enabled),
    staleTime: 5 * 60 * 1000,
  })

  const rawPreviousChartData = useMemo<GSCChartDataPoint[]>(() => {
    const gsc = comparisonMode === "year_over_year" ? adjacentHistoryQuery.data?.gsc : gscDateData.data
    const ga4 = comparisonMode === "year_over_year" ? adjacentHistoryQuery.data?.ga4 : ga4DateData.data
    const ranges = gsc?.ranges || ga4?.ranges

    return buildDailyChartSeries({
      impressionsMap: extractDateMap(gsc?.previous || [], "impressions"),
      clicksMap: extractDateMap(gsc?.previous || [], "clicks"),
      sessionsMap: extractDateMap(ga4?.previous || [], "sessions"),
      goalsMap: extractDateMap(ga4?.previous || [], "keyEvents"),
      gscDataThrough: gsc?.dataThrough,
      ga4DataThrough: ga4?.dataThrough,
      start: ranges?.previousStart,
      end: ranges?.previousEnd,
    })
  }, [comparisonMode, adjacentHistoryQuery.data, ga4DateData.data, gscDateData.data])

  const chartData = rawCurrentChartData

  const totals = useMemo(() => {
    const currentImpressions = gscDateData.data.current.reduce((sum, row) => sum + asNumber(row.impressions), 0)
    const previousImpressions = comparisonMode && !gscPreviousAvailable ? null : gscDateData.data.previous.reduce((sum, row) => sum + asNumber(row.impressions), 0)

    const currentClicks = gscDateData.data.current.reduce((sum, row) => sum + asNumber(row.clicks), 0)
    const previousClicks = comparisonMode && !gscPreviousAvailable ? null : gscDateData.data.previous.reduce((sum, row) => sum + asNumber(row.clicks), 0)

    const currentSessions = ga4DateData.data.current.reduce((sum, row) => sum + asNumber(row.sessions), 0)
    const previousSessions = comparisonMode && !ga4PreviousAvailable ? null : ga4DateData.data.previous.reduce((sum, row) => sum + asNumber(row.sessions), 0)

    const currentGoals = ga4DateData.data.current.reduce((sum, row) => sum + asNumber(row.keyEvents), 0)
    const previousGoals = comparisonMode && !ga4PreviousAvailable ? null : ga4DateData.data.previous.reduce((sum, row) => sum + asNumber(row.keyEvents), 0)

    return {
      currentImpressions,
      previousImpressions,
      currentClicks,
      previousClicks,
      currentSessions,
      previousSessions,
      currentGoals,
      previousGoals,
    }
  }, [comparisonMode, gscPreviousAvailable, ga4PreviousAvailable, ga4DateData.data.current, ga4DateData.data.previous, gscDateData.data.current, gscDateData.data.previous])

  const trendData = useMemo<GSCTrendData>(() => {
    return {
      Imp: toTrendDetail(totals.currentImpressions, totals.previousImpressions, comparisonMode),
      Clk: toTrendDetail(totals.currentClicks, totals.previousClicks, comparisonMode),
      sessions: toTrendDetail(totals.currentSessions, totals.previousSessions, comparisonMode),
      goals: toTrendDetail(totals.currentGoals, totals.previousGoals, comparisonMode),
    }
  }, [totals, comparisonMode])

  const chartLegendItems = useMemo<ChartLegendItem[]>(() => {
    const impressionsChange = getSignedChange(totals.currentImpressions, totals.previousImpressions, comparisonMode)
    const clicksChange = getSignedChange(totals.currentClicks, totals.previousClicks, comparisonMode)
    const sessionsChange = getSignedChange(totals.currentSessions, totals.previousSessions, comparisonMode)
    const goalsChange = getSignedChange(totals.currentGoals, totals.previousGoals, comparisonMode)

    return [
      {
        key: "impressions",
        icon: null,
        value: formatNumber(totals.currentImpressions),
        change: impressionsChange,
        checked: true,
        comparisonDates,
      },
      {
        key: "clicks",
        icon: null,
        value: formatNumber(totals.currentClicks),
        change: clicksChange,
        checked: true,
        comparisonDates,
      },
      {
        key: "sessions",
        icon: null,
        value: formatNumber(totals.currentSessions),
        change: sessionsChange,
        checked: true,
        comparisonDates,
      },
      {
        key: "goals",
        icon: null,
        value: formatNumber(totals.currentGoals),
        change: goalsChange,
        checked: true,
        comparisonDates,
      },
    ]
  }, [totals, comparisonMode, comparisonDates])

  const funnelData = useMemo<GSCFunnelData>(() => {
    return {
      impressions: {
        Value: totals.currentImpressions,
        Percentage: percentage(totals.currentClicks, totals.currentImpressions),
      },
      clicks: {
        Value: totals.currentClicks,
        Percentage: percentage(totals.currentGoals, totals.currentClicks),
      },
      cnv: {
        Value: totals.currentGoals,
      },
    }
  }, [totals])

  const funnelChartItems = useMemo<FunnelChartItem[]>(() => {
    return [
      {
        label: "Impressions",
        value: funnelData.impressions.Value,
        percentage: funnelData.impressions.Percentage,
      },
      {
        label: "Clicks",
        value: funnelData.clicks.Value,
        percentage: funnelData.clicks.Percentage,
      },
      {
        label: "Goals",
        value: funnelData.cnv.Value,
      },
    ]
  }, [funnelData])

  const chartConfig = useMemo(
    () => ({
      impressions: { label: "Impressions", color: "#6b7280" },
      clicks: { label: "Clicks", color: "#2563eb" },
      sessions: { label: "Sessions", color: "#ea580c" },
      goals: { label: "Goals", color: "#059669" },
    }),
    []
  )

  const normalizedChartData = useMemo(() => {
    if (chartData.length === 0) return []

    const impressionsValues = chartData.map((d) => d.impressions || 0)
    const clicksValues = chartData.map((d) => d.clicks || 0)
    const sessionsValues = chartData.map((d) => d.sessions || 0)
    const goalsValues = chartData.map((d) => d.goals || 0)

    const minImpressions = Math.min(...impressionsValues)
    const maxImpressions = Math.max(...impressionsValues)
    const minClicks = Math.min(...clicksValues)
    const maxClicks = Math.max(...clicksValues)
    const minSessions = Math.min(...sessionsValues)
    const maxSessions = Math.max(...sessionsValues)
    const minGoals = Math.min(...goalsValues)
    const maxGoals = Math.max(...goalsValues)

    const normalizeToZeroHundred = (value: number, min: number, max: number): number => {
      const numericValue = Number(value) || 0
      if (numericValue === 0) return 0
      if (max === min) return 50
      const pad = (max - min) * 0.05 || 1
      const lo = Math.max(0, min - pad)
      const hi = max + pad
      const normalized = (numericValue - lo) / (hi - lo)
      return Math.max(0, Math.min(100, normalized * 100))
    }

    const goalsMaxNorm = 78
    return chartData.map((point) => {
      const goalsNormRaw = normalizeToZeroHundred(point.goals || 0, minGoals, maxGoals)
      return {
        ...point,
        impressionsNorm: normalizeToZeroHundred(point.impressions, minImpressions, maxImpressions),
        clicksNorm: normalizeToZeroHundred(point.clicks, minClicks, maxClicks),
        sessionsNorm: normalizeToZeroHundred(point.sessions || 0, minSessions, maxSessions),
        goalsNorm: (goalsNormRaw / 100) * goalsMaxNorm,
      }
    })
  }, [chartData])

  const mergedContentGroupRows = useMemo(() => {
    return buildMergedRows({
      gscCurrent: gscContentData.data.current,
      gscPrevious: gscContentData.data.previous,
      ga4Current: ga4ContentData.data.current,
      ga4Previous: ga4ContentData.data.previous,
      ga4SourceAvailable: ga4Enabled,
      comparisonMode,
      keyNormalizer: (row, value) => {
        if (row.source === "custom") {
          const customName = String((row as GscMetricRow).group || row.keys?.[0] || value || "").trim()
          return customName ? `custom:${customName.toLowerCase()}` : null
        }

        const normalized = normalizeContentGroupKey(value)
        return normalized ? `default:${normalized}` : null
      },
      rawKeyResolver: (row, displayValue) =>
        String((row as GscMetricRow).group || row.keys?.[0] || displayValue || "").trim(),
      sourceResolver: (row) => (row.source === "custom" ? "custom" : "default"),
      gscDisplayResolver: (row) => row.keys?.[0] || row.group || row.displayName || "",
      ga4DisplayResolver: (row) => row.keys?.[0] || "",
    })
  }, [comparisonMode, ga4ContentData.data.current, ga4ContentData.data.previous, ga4Enabled, gscContentData.data.current, gscContentData.data.previous])

  const normalizedContentGroupRows = useMemo(() => {
    const map = new Map<string, MergedRow>()

    for (const row of mergedContentGroupRows) {
      const normalizedDefaultKey = normalizeContentGroupKey(row.rawKey || row.key || "")
      const identity =
        row.source === "custom"
          ? `custom:${String(row.rawKey || row.key || "").trim().toLowerCase()}`
          : normalizedDefaultKey
            ? `default:${normalizedDefaultKey}`
            : null

      if (!identity) continue
      map.set(identity, row)
    }

    return Array.from(map.values())
  }, [mergedContentGroupRows])

  const mergedTopPageRows = useMemo(() => {
    return buildMergedRows({
      gscCurrent: gscPagesData.data.current,
      gscPrevious: gscPagesData.data.previous,
      ga4Current: ga4PagesData.data.current,
      ga4Previous: ga4PagesData.data.previous,
      ga4SourceAvailable: ga4Enabled,
      comparisonMode,
      keyNormalizer: (_row, value) => normalizePageKey(value),
      rawKeyResolver: (row, displayValue) => String(row.keys?.[0] || displayValue || "").trim(),
      gscDisplayResolver: (row) => row.keys?.[0] || "",
      ga4DisplayResolver: (row) => row.keys?.[0] || "",
    })
  }, [comparisonMode, ga4Enabled, ga4PagesData.data.current, ga4PagesData.data.previous, gscPagesData.data.current, gscPagesData.data.previous])

  const topQueryRows = useMemo(() => {
    return buildGscOnlyRows(gscQueriesData.data.current, gscQueriesData.data.previous, comparisonMode)
  }, [comparisonMode, gscQueriesData.data.current, gscQueriesData.data.previous])

  const filterAndSortMergedTableData = useCallback((
    data: MergedRow[],
    filter: TableFilterType,
    sort: { column: SortColumn; direction: SortDirection },
    includeGa4Columns: boolean
  ): GSCTableDataFormatted[] => {
    return data
      .filter((row) => includeByFilter(row, filter, includeGa4Columns))
      .sort((a, b) => compareBySort(a, b, sort, filter))
      .map((row) => ({
        key: row.key,
        rawKey: row.rawKey,
        source: row.source,
        impressions: toMetricCell(row.impressions, comparisonDates),
        clicks: toMetricCell(row.clicks, comparisonDates),
        ...(includeGa4Columns
          ? {
            sessions: toMetricCell(row.sessions, comparisonDates),
            goals: toMetricCell(row.goals, comparisonDates),
          }
          : {}),
      }))
  }, [comparisonDates])

  const contentGroupsData = useMemo(() => {
    return filterAndSortMergedTableData(
      normalizedContentGroupRows,
      contentGroupsFilter,
      contentGroupsSort,
      ga4Enabled
    )
  }, [contentGroupsFilter, contentGroupsSort, filterAndSortMergedTableData, ga4Enabled, normalizedContentGroupRows])

  const topPagesData = useMemo(() => {
    return filterAndSortMergedTableData(
      mergedTopPageRows,
      topPagesFilter,
      topPagesSort,
      ga4Enabled
    )
  }, [filterAndSortMergedTableData, ga4Enabled, mergedTopPageRows, topPagesFilter, topPagesSort])

  const topQueriesData = useMemo(() => {
    const topQuerySort: { column: SortColumn; direction: SortDirection } =
      topQueriesSort.column === "sessions" || topQueriesSort.column === "goals"
        ? { column: "impressions", direction: topQueriesSort.direction }
        : topQueriesSort

    return filterAndSortMergedTableData(topQueryRows, topQueriesFilter, topQuerySort, false)
  }, [filterAndSortMergedTableData, topQueriesFilter, topQueriesSort, topQueryRows])

  const handleContentGroupsFilterChange = useCallback((filter: TableFilterType) => {
    setContentGroupsFilter(filter)
    const direction = getDefaultSortDirectionForFilter(filter)
    if (direction) {
      setContentGroupsSort((prev) => ({ ...prev, direction }))
    }
  }, [])

  const handleTopPagesFilterChange = useCallback((filter: TableFilterType) => {
    setTopPagesFilter(filter)
    const direction = getDefaultSortDirectionForFilter(filter)
    if (direction) {
      setTopPagesSort((prev) => ({ ...prev, direction }))
    }
  }, [])

  const handleTopQueriesFilterChange = useCallback((filter: TableFilterType) => {
    setTopQueriesFilter(filter)
    const direction = getDefaultSortDirectionForFilter(filter)
    if (direction) {
      setTopQueriesSort((prev) => ({ ...prev, direction }))
    }
  }, [])

  const handleContentGroupsSort = useCallback((column: SortColumn) => {
    setContentGroupsSort((prev) => ({
      column,
      direction: prev.column === column && prev.direction === "desc" ? "asc" : "desc",
    }))
  }, [])

  const handleTopPagesSort = useCallback((column: SortColumn) => {
    setTopPagesSort((prev) => ({
      column,
      direction: prev.column === column && prev.direction === "desc" ? "asc" : "desc",
    }))
  }, [])

  const handleTopQueriesSort = useCallback((column: SortColumn) => {
    const safeColumn = column === "sessions" || column === "goals" ? "impressions" : column

    setTopQueriesSort((prev) => ({
      column: safeColumn,
      direction: prev.column === safeColumn && prev.direction === "desc" ? "asc" : "desc",
    }))
  }, [])

  const hasData = chartData.some(
    (point) =>
      (point.impressions ?? 0) > 0 ||
      (point.clicks ?? 0) > 0 ||
      (point.sessions ?? 0) > 0 ||
      (point.goals ?? 0) > 0
  )

  const hasFunnelData = funnelChartItems.some((item) => item.value > 0)
  const hasContentGroupsData = normalizedContentGroupRows.length > 0
  const hasTopPagesData = mergedTopPageRows.length > 0
  const hasTopQueriesData = topQueryRows.length > 0

  const gscLoading = resolveGatedLoading(gscGate, gscBulkQuery.isLoading)
  const ga4Loading = (isQueryLoading: boolean) =>
    queryFilterActive ? false : resolveGatedLoading(ga4Gate, isQueryLoading)

  const loadingState: GSCAnalyticsLoadingState = {
    chart: gscLoading || ga4Loading(ga4DateQuery.isLoading),
    funnel: gscLoading || ga4Loading(ga4DateQuery.isLoading),
    contentGroups: gscLoading || ga4Loading(ga4ContentGroupsQuery.isLoading),
    topPages: gscLoading || ga4Loading(ga4TopPagesQuery.isLoading),
    topQueries: gscLoading,
  }

  const isLoading = Object.values(loadingState).some(Boolean)
  const isFetching = [
    gscBulkQuery,
    ga4DateQuery,
    ga4ContentGroupsQuery,
    ga4TopPagesQuery,
  ].some((query) => query.isFetching)

  const error =
    gscBulkQuery.error

  const refetch = useCallback(async () => {
    const refetches: Promise<unknown>[] = [gscBulkQuery.refetch()]

    if (!queryFilterActive) {
      refetches.push(
        ga4DateQuery.refetch(),
        ga4ContentGroupsQuery.refetch(),
        ga4TopPagesQuery.refetch()
      )
    }

    return Promise.allSettled(refetches)
  }, [
    ga4ContentGroupsQuery,
    ga4DateQuery,
    ga4TopPagesQuery,
    gscBulkQuery,
    queryFilterActive,
  ])

  return {
    chartData,
    rawCurrentChartData,
    rawPreviousChartData,
    chartRanges,
    normalizedChartData,
    chartConfig,
    chartLegendItems,
    trendData,
    funnelData,
    funnelChartItems,
    isLoading,
    isFetching,
    error,
    hasData,
    hasFunnelData,
    refetch,
    contentGroupsData,
    topPagesData,
    topQueriesData,
    contentGroupsFilter,
    topPagesFilter,
    topQueriesFilter,
    contentGroupsSort,
    topPagesSort,
    topQueriesSort,
    handleContentGroupsFilterChange,
    handleTopPagesFilterChange,
    handleTopQueriesFilterChange,
    handleContentGroupsSort,
    handleTopPagesSort,
    handleTopQueriesSort,
    hasContentGroupsData,
    hasTopPagesData,
    hasTopQueriesData,
    loadingState,
    isGa4MetricsAvailable: ga4Enabled,
    isConnectionBlocked: gscGate.isBlocked,
    isGa4ConnectionBlocked: ga4Gate.isBlocked,
  }
}
