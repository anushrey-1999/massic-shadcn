import { formatComparisonDates, getAnalyticsChange, type AnalyticsComparisonMode } from "@/utils/analytics-comparison"
import { useQuery } from "@tanstack/react-query"
import { api } from "@/hooks/use-api"
import { resolveGatedLoading, useGoogleDataGate } from "@/hooks/use-business-connections"
import { useMemo, useState, useCallback } from "react"
import type { TimePeriodValue } from "@/utils/analytics-period"
import type { ContentGroupFilterSource } from "@/utils/custom-content-groups"

export type { TimePeriodValue }
export type TableFilterType = "popular" | "growing" | "decaying"
export type GA4SortColumn = "sessions" | "goals"
export type TrackedCtaSortColumn = "users" | "conversionRate" | "goals"
export type SortDirection = "asc" | "desc"

interface V2Ranges {
  currentStart: string
  currentEnd: string
  previousStart: string
  previousEnd: string
}

interface V2Response<T = any> {
  success: boolean
  data: {
    ranges: V2Ranges
    current: T[]
    previous: T[]
    previousAvailable?: boolean
  }
}

interface Ga4MetricRow {
  keys?: string[]
  source?: ContentGroupFilterSource
  activeUsers?: number
  sessions?: number
  keyEvents?: number
  conversionRate?: number
}

export interface GA4ChartDataFormatted {
  date: string
  sessions: number
  goals: number
}

export interface GA4TableDataFormatted {
  key: string
  rawKey?: string
  source?: ContentGroupFilterSource
  sessions: { value: string | number; change?: number | null; rawValue: number; previousValue?: number; comparisonDates?: string }
  goals: { value: string | number; change?: number | null; rawValue: number; previousValue?: number; comparisonDates?: string }
}

export interface GA4ChannelDataFormatted {
  name: string
  sessions: number
  goals: number
}

export interface GA4TrackedCtaDataFormatted {
  trackedCta: string
  users: { value: string | number; change?: number | null; rawValue: number; previousValue?: number; comparisonDates?: string }
  conversionRate: { value: string | number; change?: number | null; rawValue: number; previousValue?: number; comparisonDates?: string }
  goals: { value: string | number; change?: number | null; rawValue: number; previousValue?: number; comparisonDates?: string }
}

interface TimescaleTableInternal {
  key: string
  rawKey: string
  source?: ContentGroupFilterSource
  sessions: number
  goals: number
  previousSessions: number | null
  previousGoals: number | null
  sessionsChange: number | null | undefined
  goalsChange: number | null | undefined
}

interface TrackedCtaTableInternal {
  key: string
  users: number
  goals: number
  conversionRate: number
  previousUsers: number | null
  previousGoals: number | null
  previousConversionRate: number | null
  usersChange: number | null | undefined
  goalsChange: number | null | undefined
  conversionRateChange: number | null | undefined
}

export interface GA4AnalyticsLoadingState {
  chart: boolean
  goals: boolean
  topSources: boolean
  channels: boolean
  contentGroups: boolean
  topPages: boolean
}

function formatNumber(value: number | string): string {
  if (typeof value === "string") {
    if (/[KMkm]$/.test(value.trim())) {
      return value
    }

    const cleanValue = value.replace(/,/g, "")
    const num = parseFloat(cleanValue)
    if (!Number.isFinite(num)) return "0"
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`
    return num.toLocaleString()
  }

  if (!Number.isFinite(value)) return "0"
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`
  return value.toLocaleString()
}

function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return "0%"

  const percentage = value * 100
  return `${percentage.toLocaleString(undefined, {
    minimumFractionDigits: percentage !== 0 && Math.abs(percentage) < 10 ? 1 : 0,
    maximumFractionDigits: 1,
  })}%`
}

function formatDate(dateString: string): string {
  if (!dateString) return ""
  const match = /^(\d{4})-?(\d{2})-?(\d{2})$/.exec(dateString)
  if (!match) return dateString
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  })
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

function normalizePageForDisplay(value: string): string {
  const raw = String(value || "").trim()
  if (!raw) return "/"

  try {
    const candidate = raw.startsWith("/")
      ? `https://placeholder.local${raw}`
      : raw.startsWith("http://") || raw.startsWith("https://")
        ? raw
        : `https://${raw}`

    const parsed = new URL(candidate)
    const pathname = (parsed.pathname || "/").replace(/\/+/g, "/")
    const normalizedPath = pathname === "/" ? "/" : pathname.replace(/\/+$/g, "")
    return `${normalizedPath}${parsed.search || ""}`
  } catch {
    if (raw.startsWith("/")) return raw
    const stripped = raw
      .replace(/^[a-z]+:\/\//i, "")
      .replace(/^[^/]+/, "")
    return stripped || "/"
  }
}

function asNumber(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

function signedChange(current: number, previous: number | null, mode?: AnalyticsComparisonMode) {
  if (mode || previous === null) return getAnalyticsChange(current, previous)
  if (previous <= 0) {
    return current > 0 ? Infinity : 0
  }

  const pct = ((current - previous) / previous) * 100
  return Number.isFinite(pct) ? Math.round(pct) : 0
}

function sumRows(rows: Ga4MetricRow[], metric: "sessions" | "keyEvents"): number {
  return (rows || []).reduce((sum, row) => sum + asNumber(row?.[metric]), 0)
}

function buildEmptyV2Response(): V2Response<Ga4MetricRow> {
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

function buildTimescaleRowIdentity(row?: Ga4MetricRow): string {
  const rawKey = String(row?.keys?.[0] || "").trim()
  const source = row?.source === "custom" ? "custom" : "default"
  return `${source}:${rawKey.toLowerCase()}`
}

function buildTimescaleTableRows(current: Ga4MetricRow[], previous: Ga4MetricRow[], comparisonMode?: AnalyticsComparisonMode): TimescaleTableInternal[] {
  const previousMap = new Map<string, Ga4MetricRow>()

  for (const row of previous || []) {
    const key = buildTimescaleRowIdentity(row)
    if (!key) continue
    previousMap.set(key, row)
  }

  return (current || []).map((row) => {
    const keyRaw = String(row?.keys?.[0] || "").trim()
    const keyNormalized = buildTimescaleRowIdentity(row)
    const previousRow = previousMap.get(keyNormalized)

    const sessionsCurrent = asNumber(row?.sessions)
    const sessionsPrevious = comparisonMode && !previousRow ? null : asNumber(previousRow?.sessions)
    const goalsCurrent = asNumber(row?.keyEvents)
    const goalsPrevious = comparisonMode && !previousRow ? null : asNumber(previousRow?.keyEvents)

    return {
      key: keyRaw,
      rawKey: keyRaw,
      source: row?.source === "custom" ? "custom" : "default",
      sessions: sessionsCurrent,
      goals: goalsCurrent,
      previousSessions: sessionsPrevious,
      previousGoals: goalsPrevious,
      sessionsChange: signedChange(sessionsCurrent, sessionsPrevious, comparisonMode),
      goalsChange: signedChange(goalsCurrent, goalsPrevious, comparisonMode),
    }
  })
}

function buildTrackedCtaRowIdentity(row?: Ga4MetricRow): string {
  return String(row?.keys?.[0] || "").trim().toLowerCase()
}

function buildTrackedCtaTableRows(current: Ga4MetricRow[], previous: Ga4MetricRow[], comparisonMode?: AnalyticsComparisonMode): TrackedCtaTableInternal[] {
  const currentMap = new Map<string, Ga4MetricRow>()
  const previousMap = new Map<string, Ga4MetricRow>()

  for (const row of current || []) {
    const key = buildTrackedCtaRowIdentity(row)
    if (!key) continue
    currentMap.set(key, row)
  }

  for (const row of previous || []) {
    const key = buildTrackedCtaRowIdentity(row)
    if (!key) continue
    previousMap.set(key, row)
  }

  const orderedKeys = [
    ...Array.from(currentMap.keys()),
    ...Array.from(previousMap.keys()).filter((key) => !currentMap.has(key)),
  ]

  return orderedKeys.map((identity) => {
    const currentRow = currentMap.get(identity)
    const previousRow = previousMap.get(identity)
    const key = String(currentRow?.keys?.[0] || previousRow?.keys?.[0] || "").trim()
    const comparable = !comparisonMode || Boolean(currentRow && previousRow)

    const currentUsers = asNumber(currentRow?.activeUsers)
    const previousUsers = comparable ? asNumber(previousRow?.activeUsers) : null
    const currentGoals = asNumber(currentRow?.keyEvents)
    const previousGoals = comparable ? asNumber(previousRow?.keyEvents) : null
    const currentConversionRate = asNumber(currentRow?.conversionRate)
    const previousConversionRate = comparable ? asNumber(previousRow?.conversionRate) : null

    return {
      key,
      users: currentUsers,
      goals: currentGoals,
      conversionRate: currentConversionRate,
      previousUsers,
      previousGoals,
      previousConversionRate,
      usersChange: signedChange(currentUsers, previousUsers, comparisonMode),
      goalsChange: signedChange(currentGoals, previousGoals, comparisonMode),
      conversionRateChange: signedChange(currentConversionRate, previousConversionRate, comparisonMode),
    }
  }).filter((row) => row.key)
}

function includeTimescaleRow(row: TimescaleTableInternal, filter: TableFilterType): boolean {
  if (filter === "popular") return true

  if (filter === "growing") {
    return (row.sessionsChange ?? 0) > 0 || (row.goalsChange ?? 0) > 0
  }

  return (row.sessionsChange ?? 0) < 0 || (row.goalsChange ?? 0) < 0
}

function compareSortValues(aValue: number | null, bValue: number | null, direction: SortDirection): number {
  if (aValue === bValue) return 0
  if (aValue === null) return 1
  if (bValue === null) return -1
  if (direction === "desc") {
    return aValue > bValue ? -1 : 1
  }

  return aValue < bValue ? -1 : 1
}

function getTimescaleSortValue(
  row: TimescaleTableInternal,
  column: GA4SortColumn,
  useDifference: boolean
): number | null {
  const current = column === "sessions" ? row.sessions : row.goals
  const previous = column === "sessions" ? row.previousSessions : row.previousGoals
  if (!useDifference) return current
  return previous === null ? null : current - previous
}

function sortTimescaleRows(
  rows: TimescaleTableInternal[],
  sort: { column: GA4SortColumn; direction: SortDirection },
  filter: TableFilterType
): TimescaleTableInternal[] {
  return [...rows].sort((a, b) => {
    const useDifference = filter !== "popular"
    return compareSortValues(
      getTimescaleSortValue(a, sort.column, useDifference),
      getTimescaleSortValue(b, sort.column, useDifference),
      sort.direction
    )
  })
}

function includeTrackedCtaRow(row: TrackedCtaTableInternal, filter: TableFilterType): boolean {
  if (filter === "popular") return true

  if (filter === "growing") {
    return (row.usersChange ?? 0) > 0 || (row.goalsChange ?? 0) > 0 || (row.conversionRateChange ?? 0) > 0
  }

  return (row.usersChange ?? 0) < 0 || (row.goalsChange ?? 0) < 0 || (row.conversionRateChange ?? 0) < 0
}

function getTrackedCtaSortValue(
  row: TrackedCtaTableInternal,
  column: TrackedCtaSortColumn,
  useDifference: boolean
): number | null {
  if (!useDifference) return row[column]
  if (column === "users") {
    return row.previousUsers === null ? null : row.users - row.previousUsers
  }

  if (column === "conversionRate") {
    return row.previousConversionRate === null ? null : row.conversionRate - row.previousConversionRate
  }

  return row.previousGoals === null ? null : row.goals - row.previousGoals
}

function sortTrackedCtaRows(
  rows: TrackedCtaTableInternal[],
  sort: { column: TrackedCtaSortColumn; direction: SortDirection },
  filter: TableFilterType
): TrackedCtaTableInternal[] {
  return [...rows].sort((a, b) => {
    const useDifference = filter !== "popular"
    return compareSortValues(
      getTrackedCtaSortValue(a, sort.column, useDifference),
      getTrackedCtaSortValue(b, sort.column, useDifference),
      sort.direction
    )
  })
}

function getDefaultSortDirectionForFilter(filter: TableFilterType): SortDirection | null {
  if (filter === "growing") return "desc"
  if (filter === "decaying") return "asc"
  return null
}

export type GA4TrafficScope = "all" | "organic"

function buildBasePayload(
  businessUniqueId: string | null,
  period: TimePeriodValue,
  website: string,
  trafficScope: GA4TrafficScope,
  comparisonMode?: AnalyticsComparisonMode,
) {
  return {
    businessUniqueId: businessUniqueId || undefined,
    site_url: website,
    period,
    comparisonMode,
    traffic_scope: trafficScope,
  }
}

export function useGA4Analytics(
  businessUniqueId: string | null,
  website: string | null,
  period: TimePeriodValue = "3 months",
  trafficScope: GA4TrafficScope = "all",
  comparisonMode?: AnalyticsComparisonMode,
) {
  const [goalsFilter, setGoalsFilter] = useState<TableFilterType>("popular")
  const [topSourcesFilter, setTopSourcesFilter] = useState<TableFilterType>("popular")
  const [contentGroupsFilter, setContentGroupsFilter] = useState<TableFilterType>("popular")
  const [topPagesFilter, setTopPagesFilter] = useState<TableFilterType>("popular")

  const [goalsSort, setGoalsSort] = useState<{ column: TrackedCtaSortColumn; direction: SortDirection }>({ column: "goals", direction: "desc" })
  const [topSourcesSort, setTopSourcesSort] = useState<{ column: GA4SortColumn; direction: SortDirection }>({ column: "sessions", direction: "desc" })
  const [contentGroupsSort, setContentGroupsSort] = useState<{ column: GA4SortColumn; direction: SortDirection }>({ column: "sessions", direction: "desc" })
  const [topPagesSort, setTopPagesSort] = useState<{ column: GA4SortColumn; direction: SortDirection }>({ column: "sessions", direction: "desc" })

  const gate = useGoogleDataGate(businessUniqueId, "ga4")
  const enabled = gate.enabled && Boolean(businessUniqueId && website)
  const basePayload = useMemo(
    () => (website ? buildBasePayload(businessUniqueId, period, website, trafficScope, comparisonMode) : null),
    [businessUniqueId, period, website, trafficScope, comparisonMode]
  )

  const dateQuery = useQuery<V2Response<Ga4MetricRow>>({
    queryKey: ["ga4-date-all", trafficScope, businessUniqueId, website, period, comparisonMode],
    queryFn: async () => {
      if (!basePayload) {
        throw new Error("Missing business ID or website")
      }

      try {
        return await api.post<V2Response<Ga4MetricRow>>("/analytics/ga4/analytics-v2", "node", {
          ...basePayload,
          dimension: "date",
        })
      } catch {
        return buildEmptyV2Response()
      }
    },
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  })

  const contentGroupQuery = useQuery<V2Response<Ga4MetricRow>>({
    queryKey: ["ga4-content-group-all", trafficScope, businessUniqueId, website, period, comparisonMode],
    queryFn: async () => {
      if (!basePayload) {
        throw new Error("Missing business ID or website")
      }

      try {
        return await api.post<V2Response<Ga4MetricRow>>("/analytics/ga4/analytics-v2", "node", {
          ...basePayload,
          dimension: "content_group",
          limit: 200,
        })
      } catch {
        return buildEmptyV2Response()
      }
    },
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  })

  const pageQuery = useQuery<V2Response<Ga4MetricRow>>({
    queryKey: ["ga4-page-all", trafficScope, businessUniqueId, website, period, comparisonMode],
    queryFn: async () => {
      if (!basePayload) {
        throw new Error("Missing business ID or website")
      }

      try {
        return await api.post<V2Response<Ga4MetricRow>>("/analytics/ga4/analytics-v2", "node", {
          ...basePayload,
          dimension: "page",
          limit: 300,
        })
      } catch {
        return buildEmptyV2Response()
      }
    },
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  })

  const trackedCtaQuery = useQuery<V2Response<Ga4MetricRow>>({
    queryKey: ["ga4-tracked-cta", trafficScope, businessUniqueId, website, period, comparisonMode],
    queryFn: async () => {
      if (!basePayload) {
        throw new Error("Missing business ID or website")
      }

      try {
        return await api.post<V2Response<Ga4MetricRow>>("/analytics/ga4/analytics-v2", "node", {
          ...basePayload,
          dimension: "tracked_cta",
          limit: 200,
        })
      } catch {
        return buildEmptyV2Response()
      }
    },
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  })

  const sourceMediumQuery = useQuery<V2Response<Ga4MetricRow>>({
    queryKey: ["ga4-source-medium", trafficScope, businessUniqueId, website, period, comparisonMode],
    queryFn: async () => {
      if (!basePayload) {
        throw new Error("Missing business ID or website")
      }

      try {
        return await api.post<V2Response<Ga4MetricRow>>("/analytics/ga4/analytics-v2", "node", {
          ...basePayload,
          dimension: "source_medium",
          limit: 200,
        })
      } catch {
        return buildEmptyV2Response()
      }
    },
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  })

  const channelGroupQuery = useQuery<V2Response<Ga4MetricRow>>({
    queryKey: ["ga4-channel-group", trafficScope, businessUniqueId, website, period, comparisonMode],
    queryFn: async () => {
      if (!basePayload) {
        throw new Error("Missing business ID or website")
      }

      try {
        return await api.post<V2Response<Ga4MetricRow>>("/analytics/ga4/analytics-v2", "node", {
          ...basePayload,
          dimension: "channel_group",
          limit: 100,
        })
      } catch {
        return buildEmptyV2Response()
      }
    },
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  })

  const dateData = dateQuery.data ?? buildEmptyV2Response()
  const contentGroupData = contentGroupQuery.data ?? buildEmptyV2Response()
  const pageData = pageQuery.data ?? buildEmptyV2Response()
  const trackedCtaData = trackedCtaQuery.data ?? buildEmptyV2Response()
  const sourceMediumData = sourceMediumQuery.data ?? buildEmptyV2Response()
  const channelGroupData = channelGroupQuery.data ?? buildEmptyV2Response()

  const dateRows = dateData.data.current
  const previousDateRows = dateData.data.previous
  const previousAvailable = dateData.data.previousAvailable ?? previousDateRows.length > 0
  const comparisonDates = comparisonMode ? formatComparisonDates(dateData.data.ranges) : undefined

  const chartData = useMemo<GA4ChartDataFormatted[]>(() => {
    return dateRows
      .map((row) => {
        const dateKey = normalizeDateKey(String(row?.keys?.[0] || ""))
        if (!dateKey) return null

        return {
          date: formatDate(dateKey),
          sessions: asNumber(row?.sessions),
          goals: asNumber(row?.keyEvents),
        }
      })
      .filter((row): row is GA4ChartDataFormatted => row !== null)
  }, [dateRows])

  const sessionsMetric = useMemo(() => {
    const current = sumRows(dateRows, "sessions")
    const previous = comparisonMode && !previousAvailable ? null : sumRows(previousDateRows, "sessions")
    return {
      value: formatNumber(current),
      change: signedChange(current, previous, comparisonMode),
      comparisonDates,
    }
  }, [dateRows, previousDateRows, previousAvailable, comparisonMode, comparisonDates])

  const goalsMetric = useMemo(() => {
    const current = sumRows(dateRows, "keyEvents")
    const previous = comparisonMode && !previousAvailable ? null : sumRows(previousDateRows, "keyEvents")
    return {
      value: formatNumber(current),
      change: signedChange(current, previous, comparisonMode),
      comparisonDates,
    }
  }, [dateRows, previousDateRows, previousAvailable, comparisonMode, comparisonDates])

  const goalsRows = useMemo(() => {
    return buildTrackedCtaTableRows(trackedCtaData.data.current, trackedCtaData.data.previous, comparisonMode)
  }, [trackedCtaData.data.current, trackedCtaData.data.previous, comparisonMode])

  const contentGroupRows = useMemo(() => {
    return buildTimescaleTableRows(contentGroupData.data.current, contentGroupData.data.previous, comparisonMode)
  }, [contentGroupData.data.current, contentGroupData.data.previous, comparisonMode])

  const topPageRows = useMemo(() => {
    return buildTimescaleTableRows(pageData.data.current, pageData.data.previous, comparisonMode)
  }, [pageData.data.current, pageData.data.previous, comparisonMode])

  const sourceMediumRows = useMemo(() => {
    return buildTimescaleTableRows(sourceMediumData.data.current, sourceMediumData.data.previous, comparisonMode)
  }, [sourceMediumData.data.current, sourceMediumData.data.previous, comparisonMode])

  const channelRows = useMemo(() => {
    return buildTimescaleTableRows(channelGroupData.data.current, channelGroupData.data.previous, comparisonMode)
  }, [channelGroupData.data.current, channelGroupData.data.previous, comparisonMode])

  const goalsData = useMemo<GA4TrackedCtaDataFormatted[]>(() => {
    return sortTrackedCtaRows(
      goalsRows.filter((row) => includeTrackedCtaRow(row, goalsFilter)),
      goalsSort,
      goalsFilter
    ).map((row) => ({
      trackedCta: row.key,
      users: {
        value: formatNumber(row.users),
        change: row.usersChange,
        rawValue: row.users,
        previousValue: row.previousUsers ?? undefined,
        comparisonDates,
      },
      conversionRate: {
        value: formatPercent(row.conversionRate),
        change: row.conversionRateChange,
        rawValue: row.conversionRate * 100,
        previousValue: row.previousConversionRate === null ? undefined : row.previousConversionRate * 100,
        comparisonDates,
      },
      goals: {
        value: formatNumber(row.goals),
        change: row.goalsChange,
        rawValue: row.goals,
        previousValue: row.previousGoals ?? undefined,
        comparisonDates,
      },
    }))
  }, [goalsFilter, goalsRows, goalsSort, comparisonDates])

  const topSourcesData = useMemo<GA4TableDataFormatted[]>(() => {
    return sortTimescaleRows(
      sourceMediumRows.filter((row) => includeTimescaleRow(row, topSourcesFilter)),
      topSourcesSort,
      topSourcesFilter
    ).map((row) => ({
      key: row.key,
      rawKey: row.rawKey,
      source: row.source,
      sessions: {
        value: formatNumber(row.sessions),
        change: row.sessionsChange,
        rawValue: row.sessions,
        previousValue: row.previousSessions ?? undefined,
        comparisonDates,
      },
      goals: {
        value: formatNumber(row.goals),
        change: row.goalsChange,
        rawValue: row.goals,
        previousValue: row.previousGoals ?? undefined,
        comparisonDates,
      },
    }))
  }, [sourceMediumRows, topSourcesFilter, topSourcesSort])

  const contentGroupsData = useMemo<GA4TableDataFormatted[]>(() => {
    return sortTimescaleRows(
      contentGroupRows.filter((row) => includeTimescaleRow(row, contentGroupsFilter)),
      contentGroupsSort,
      contentGroupsFilter
    ).map((row) => ({
      key: row.key,
      sessions: {
        value: formatNumber(row.sessions),
        change: row.sessionsChange,
        rawValue: row.sessions,
        previousValue: row.previousSessions ?? undefined,
        comparisonDates,
      },
      goals: {
        value: formatNumber(row.goals),
        change: row.goalsChange,
        rawValue: row.goals,
        previousValue: row.previousGoals ?? undefined,
        comparisonDates,
      },
    }))
  }, [contentGroupRows, contentGroupsFilter, contentGroupsSort])

  const topPagesData = useMemo<GA4TableDataFormatted[]>(() => {
    return sortTimescaleRows(
      topPageRows.filter((row) => includeTimescaleRow(row, topPagesFilter)),
      topPagesSort,
      topPagesFilter
    ).map((row) => ({
      key: normalizePageForDisplay(row.key),
      rawKey: row.rawKey,
      source: row.source,
      sessions: {
        value: formatNumber(row.sessions),
        change: row.sessionsChange,
        rawValue: row.sessions,
        previousValue: row.previousSessions ?? undefined,
        comparisonDates,
      },
      goals: {
        value: formatNumber(row.goals),
        change: row.goalsChange,
        rawValue: row.goals,
        previousValue: row.previousGoals ?? undefined,
        comparisonDates,
      },
    }))
  }, [topPageRows, topPagesFilter, topPagesSort])

  const channelsData = useMemo<GA4ChannelDataFormatted[]>(() => {
    return [...channelRows]
      .sort((a, b) => b.sessions - a.sessions)
      .map((row) => ({
        name: row.key || "(not set)",
        sessions: row.sessions,
        goals: row.goals,
      }))
  }, [channelRows])

  const normalizedChartData = useMemo(() => {
    if (chartData.length === 0) return []

    const sessionsValues = chartData.map((d) => d.sessions || 0)
    const goalsValues = chartData.map((d) => d.goals || 0)

    const minSessions = Math.min(...sessionsValues)
    const maxSessions = Math.max(...sessionsValues)
    const minGoals = Math.min(...goalsValues)
    const maxGoals = Math.max(...goalsValues)

    const scaleValueToBand = (value: number, min: number, max: number, bandStart: number, bandEnd: number): number => {
      if (max === min) return (bandStart + bandEnd) / 2
      const normalized = (value - min) / (max - min)
      return bandStart + normalized * (bandEnd - bandStart)
    }

    return chartData.map((point) => ({
      ...point,
      sessionsNorm: scaleValueToBand(point.sessions, minSessions, maxSessions, 50, 100),
      goalsNorm: scaleValueToBand(point.goals, minGoals, maxGoals, 0, 50),
    }))
  }, [chartData])

  const normalizedChannelsData = useMemo(() => {
    if (channelsData.length === 0) return []

    const maxSessions = Math.max(...channelsData.map((item) => item.sessions || 0))
    const maxGoals = Math.max(...channelsData.map((item) => item.goals || 0))
    const scaleNonZeroValue = (value: number, max: number, maxWidth: number) => {
      if (value <= 0 || max <= 0) return 0
      return 4 + (Math.log1p(value) / Math.log1p(max)) * (maxWidth - 4)
    }

    return channelsData.map((item) => {
      const sessions = item.sessions || 0
      const goals = item.goals || 0
      const sessionsNorm = scaleNonZeroValue(sessions, maxSessions, 100)
      const goalsNorm = scaleNonZeroValue(goals, maxGoals, 85)
      const visibleSessionsNorm = sessions > 0 ? Math.min(Math.max(sessionsNorm, goalsNorm + 10), 100) : 0

      return {
        ...item,
        sessionsNorm: visibleSessionsNorm,
        goalsNorm: Math.min(goalsNorm, visibleSessionsNorm * 0.85),
      }
    })
  }, [channelsData])

  const handleGoalsFilterChange = useCallback((filter: TableFilterType) => {
    setGoalsFilter(filter)
    const direction = getDefaultSortDirectionForFilter(filter)
    if (direction) {
      setGoalsSort((prev) => ({ ...prev, direction }))
    }
  }, [])

  const handleTopSourcesFilterChange = useCallback((filter: TableFilterType) => {
    setTopSourcesFilter(filter)
    const direction = getDefaultSortDirectionForFilter(filter)
    if (direction) {
      setTopSourcesSort((prev) => ({ ...prev, direction }))
    }
  }, [])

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

  const handleGoalsSort = useCallback((column: TrackedCtaSortColumn) => {
    setGoalsSort((prev) => ({
      column,
      direction: prev.column === column && prev.direction === "desc" ? "asc" : "desc",
    }))
  }, [])

  const handleTopSourcesSort = useCallback((column: GA4SortColumn) => {
    setTopSourcesSort((prev) => ({
      column,
      direction: prev.column === column && prev.direction === "desc" ? "asc" : "desc",
    }))
  }, [])

  const handleContentGroupsSort = useCallback((column: GA4SortColumn) => {
    setContentGroupsSort((prev) => ({
      column,
      direction: prev.column === column && prev.direction === "desc" ? "asc" : "desc",
    }))
  }, [])

  const handleTopPagesSort = useCallback((column: GA4SortColumn) => {
    setTopPagesSort((prev) => ({
      column,
      direction: prev.column === column && prev.direction === "desc" ? "asc" : "desc",
    }))
  }, [])

  const hasChartData = chartData.some((row) => row.sessions > 0 || row.goals > 0)
  const hasGoalsData = goalsData.length > 0
  const hasTopSourcesData = topSourcesData.length > 0
  const hasContentGroupsData = contentGroupsData.length > 0
  const hasTopPagesData = topPagesData.length > 0
  const hasChannelsData = channelsData.length > 0

  const loadingState: GA4AnalyticsLoadingState = {
    chart: resolveGatedLoading(gate, dateQuery.isLoading),
    goals: resolveGatedLoading(gate, trackedCtaQuery.isLoading),
    topSources: resolveGatedLoading(gate, sourceMediumQuery.isLoading),
    channels: resolveGatedLoading(gate, channelGroupQuery.isLoading),
    contentGroups: resolveGatedLoading(gate, contentGroupQuery.isLoading),
    topPages: resolveGatedLoading(gate, pageQuery.isLoading),
  }

  const isLoading = Object.values(loadingState).some(Boolean)
  const isFetching = [
    dateQuery,
    contentGroupQuery,
    pageQuery,
    trackedCtaQuery,
    sourceMediumQuery,
    channelGroupQuery,
  ].some((query) => query.isFetching)

  const refetch = useCallback(async () => {
    return Promise.allSettled([
      dateQuery.refetch(),
      contentGroupQuery.refetch(),
      pageQuery.refetch(),
      trackedCtaQuery.refetch(),
      sourceMediumQuery.refetch(),
      channelGroupQuery.refetch(),
    ])
  }, [channelGroupQuery, contentGroupQuery, dateQuery, pageQuery, sourceMediumQuery, trackedCtaQuery])

  return {
    chartData,
    normalizedChartData,
    normalizedChannelsData,
    sessionsMetric,
    goalsMetric,
    mainStats: null,
    goalsData,
    topSourcesData,
    contentGroupsData,
    topPagesData,
    channelsData,
    goalsFilter,
    topSourcesFilter,
    contentGroupsFilter,
    topPagesFilter,
    goalsSort,
    topSourcesSort,
    contentGroupsSort,
    topPagesSort,
    handleGoalsFilterChange,
    handleTopSourcesFilterChange,
    handleContentGroupsFilterChange,
    handleTopPagesFilterChange,
    handleGoalsSort,
    handleTopSourcesSort,
    handleContentGroupsSort,
    handleTopPagesSort,
    isLoading,
    isFetching,
    error: null,
    refetch,
    hasChartData,
    hasGoalsData,
    hasTopSourcesData,
    hasContentGroupsData,
    hasTopPagesData,
    hasChannelsData,
    loadingState,
    isConnectionBlocked: gate.isBlocked,
  }
}
