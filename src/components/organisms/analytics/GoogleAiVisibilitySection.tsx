"use client";

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ChartSpline,
  Eye,
  Info,
  ListOrdered,
  Loader2,
  MousePointerClick,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import {
  useGscAiVisibility,
  type GscAiSortKey,
  type GscAiTableFilter,
} from "@/hooks/use-gsc-ai-visibility";
import type { TimePeriodValue } from "@/utils/analytics-period";
import type {
  DeepdiveApiFilter,
  DeepdiveFilter,
} from "@/hooks/use-organic-deepdive-filters";
import {
  calculateTrailingMovingAverage,
  getAvailableAnalyticsGroupings,
  getFallbackAnalyticsGrouping,
  groupAnalyticsChartData,
  type AnalyticsGroupBy,
  type GroupedAnalyticsChartPoint,
} from "@/utils/analytics-chart-grouping";
import { ANALYTICS_CHART_STYLE, CHART_SERIES_COLORS } from "@/utils/analytics-metrics";
import { calculateTrend } from "@/utils/gsc-deepdive-utils";
import { MetricCard } from "@/components/molecules/analytics/MetricCard";
import { ChartLegend } from "@/components/molecules/analytics/ChartLegend";
import { ChartOverlayToggle } from "@/components/molecules/analytics/ChartOverlayToggle";
import { AnalyticsChartTooltip } from "@/components/molecules/analytics/AnalyticsChartTooltip";
import {
  DataTable,
  type DataTableColumn,
  type DataTableMetricCell,
  type DataTableRow,
  type SortConfig,
} from "@/components/molecules/analytics/DataTable";
import { DataTableModal } from "@/components/molecules/analytics/DataTableModal";
import { ContentGroupsIcon } from "@/components/molecules/analytics/ContentGroupsIcon";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface GoogleAiVisibilitySectionProps {
  businessId: string | null;
  period: TimePeriodValue;
  groupBy: AnalyticsGroupBy;
  visibleLines: Record<string, boolean>;
  filters?: DeepdiveApiFilter[];
  onSelectFilter?: (filter: DeepdiveFilter) => void;
  onOpenCustomContentGroups?: () => void;
  onAvailableGroupingsChange: (options: AnalyticsGroupBy[]) => void;
}

const CHART_METRIC_KEYS = ["impressions", "clicks"] as const;

const TABLE_TABS = [
  { icon: <ListOrdered className="h-4 w-4" />, value: "all" },
  { icon: <TrendingUp className="h-4 w-4" />, value: "growing" },
  { icon: <TrendingDown className="h-4 w-4" />, value: "decaying" },
];

const MODAL_TABS = [
  { icon: <ListOrdered className="h-4 w-4" />, value: "all", label: "Popular" },
  { icon: <TrendingUp className="h-4 w-4" />, value: "growing", label: "Growing" },
  { icon: <TrendingDown className="h-4 w-4" />, value: "decaying", label: "Decaying" },
];

const SORT_KEYS = new Set<string>(["impressions", "clicks", "ctr"]);

function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "0";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return Math.round(value).toLocaleString();
}

function formatChartMetricValue(value: number | undefined): string {
  return (value ?? 0).toLocaleString("en-US", {
    maximumFractionDigits: 0,
  });
}

function formatCtr(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `${(value * 100).toLocaleString(undefined, { maximumFractionDigits: 1 })}%`;
}

function getSignedChange(current: number, previous: number): number {
  const trend = calculateTrend(current, previous);
  if (trend.isInfinity) {
    return current > 0 ? Infinity : 0;
  }
  if (trend.trend === "down") return -trend.value;
  if (trend.trend === "up") return trend.value;
  return 0;
}

function normalizePageForDisplay(value: string): string {
  const raw = String(value || "").trim();
  if (!raw) return "/";
  if (raw.startsWith("/")) return raw;
  if (raw.startsWith("?") || raw.startsWith("#")) return `/${raw}`;

  const noScheme = raw.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "");
  const noLeadingSlashes = noScheme.replace(/^\/\//, "");
  const firstSlashIndex = noLeadingSlashes.indexOf("/");
  if (firstSlashIndex < 0) return "/";

  const maybeHost = noLeadingSlashes.slice(0, firstSlashIndex);
  if (maybeHost.includes(".") || maybeHost.includes(":") || maybeHost === "localhost") {
    return noLeadingSlashes.slice(firstSlashIndex) || "/";
  }

  return raw;
}

function normalizeToZeroHundred(value: number, min: number, max: number): number {
  const numericValue = Number(value) || 0;
  if (numericValue === 0) return 0;
  if (max === min) return 50;
  const pad = (max - min) * 0.05 || 1;
  const lo = Math.max(0, min - pad);
  const hi = max + pad;
  const normalized = (numericValue - lo) / (hi - lo);
  return Math.max(0, Math.min(100, normalized * 100));
}

function toCountMetricCell(current: number, previous: number): DataTableMetricCell {
  return {
    value: formatNumber(current),
    rawValue: current,
    previousValue: previous,
    change: getSignedChange(current, previous),
  };
}

function toCtrMetricCell(
  currentCtr: number | null,
  previousCtr: number | null
): DataTableMetricCell {
  const hasChange = currentCtr !== null && previousCtr !== null;
  const changePp = hasChange
    ? Number(((currentCtr - previousCtr) * 100).toFixed(1))
    : undefined;
  return {
    value: formatCtr(currentCtr),
    rawValue: currentCtr === null ? undefined : Number((currentCtr * 100).toFixed(1)),
    previousValue:
      previousCtr === null ? undefined : Number((previousCtr * 100).toFixed(1)),
    change: changePp,
    changeUnit: changePp !== undefined ? "pp" : undefined,
  };
}

export function GoogleAiVisibilitySection({
  businessId,
  period,
  groupBy,
  visibleLines,
  filters = [],
  onSelectFilter,
  onOpenCustomContentGroups,
  onAvailableGroupingsChange,
}: GoogleAiVisibilitySectionProps) {
  const chartId = useId().replace(/:/g, "");
  const [movingAverageOn, setMovingAverageOn] = useState(false);

  const [cgFilter, setCgFilter] = useState<GscAiTableFilter>("all");
  const [cgSort, setCgSort] = useState<SortConfig>({ column: "impressions", direction: "desc" });

  const [pageFilter, setPageFilter] = useState<GscAiTableFilter>("all");
  const [pageSort, setPageSort] = useState<SortConfig>({ column: "impressions", direction: "desc" });

  const [expanded, setExpanded] = useState<"content_groups" | "pages" | null>(null);
  const [modalPage, setModalPage] = useState(0);
  const [modalPageSize, setModalPageSize] = useState(25);

  useEffect(() => {
    setModalPage(0);
    setExpanded(null);
  }, [businessId, period, filters]);

  const summaryQuery = useGscAiVisibility({
    businessUniqueId: businessId,
    period,
    surface: "web",
    filters,
    include: ["summary"],
  });

  const contentGroupsQuery = useGscAiVisibility({
    businessUniqueId: businessId,
    period,
    surface: "web",
    filters,
    tableFilter: cgFilter,
    sortBy: (SORT_KEYS.has(cgSort.column) ? cgSort.column : "impressions") as GscAiSortKey,
    sortDirection: cgSort.direction,
    include: ["content_groups"],
  });

  const pagesQuery = useGscAiVisibility({
    businessUniqueId: businessId,
    period,
    surface: "web",
    filters,
    tableFilter: pageFilter,
    sortBy: (SORT_KEYS.has(pageSort.column) ? pageSort.column : "impressions") as GscAiSortKey,
    sortDirection: pageSort.direction,
    offset: 0,
    limit: 10,
    include: ["pages"],
  });

  const expandedPagesQuery = useGscAiVisibility({
    businessUniqueId: businessId,
    period,
    surface: "web",
    filters,
    tableFilter: pageFilter,
    sortBy: (SORT_KEYS.has(pageSort.column) ? pageSort.column : "impressions") as GscAiSortKey,
    sortDirection: pageSort.direction,
    offset: modalPage * modalPageSize,
    limit: modalPageSize,
    include: ["pages"],
    enabled: expanded === "pages",
  });

  const data = summaryQuery.data?.data;
  const gate = summaryQuery.gate;

  const availableGroupings = useMemo(
    () =>
      getAvailableAnalyticsGroupings(
        data?.ranges?.current?.start,
        data?.ranges?.current?.end
      ),
    [data?.ranges?.current?.start, data?.ranges?.current?.end]
  );

  const effectiveGroupBy = useMemo(
    () => getFallbackAnalyticsGrouping(groupBy, availableGroupings),
    [availableGroupings, groupBy]
  );

  useEffect(() => {
    if (!data?.ranges) return;
    onAvailableGroupingsChange(availableGroupings);
  }, [availableGroupings, data?.ranges, onAvailableGroupingsChange]);

  useEffect(() => {
    if (effectiveGroupBy !== "day" && movingAverageOn) {
      setMovingAverageOn(false);
    }
  }, [effectiveGroupBy, movingAverageOn]);

  const showMovingAverage = movingAverageOn && effectiveGroupBy === "day";

  const showImpressions = visibleLines.impressions !== false;
  const showClicks = visibleLines.clicks !== false;
  const visibleCount = CHART_METRIC_KEYS.filter((key) =>
    key === "impressions" ? showImpressions : showClicks
  ).length;
  const singleMetricMode = visibleCount === 1;

  const groupedChartData = useMemo<GroupedAnalyticsChartPoint[]>(() => {
    if (!data?.series?.length) return [];

    const rawPoints = data.series.map((point) => ({
      date: point.date,
      dateKey: point.date,
      impressions: point.impressions ?? 0,
      clicks: point.clicks ?? 0,
      sessions: 0,
      goals: 0,
      gscAvailable: point.available,
    }));

    const preparedPoints = showMovingAverage
      ? calculateTrailingMovingAverage(
          rawPoints.filter((point) => point.gscAvailable !== false),
          7
        )
      : rawPoints;

    return groupAnalyticsChartData(
      preparedPoints,
      effectiveGroupBy,
      data.ranges.current.start,
      data.ranges.current.end
    );
  }, [data, effectiveGroupBy, showMovingAverage]);

  const normalizedGroupedChartData = useMemo(() => {
    if (groupedChartData.length === 0) return [];

    const gscPoints = groupedChartData.filter((d) => d.gscAvailable !== false);
    const impressionsValues = gscPoints.map((d) => d.impressions || 0);
    const clicksValues = gscPoints.map((d) => d.clicks || 0);

    const minImpressions = impressionsValues.length ? Math.min(...impressionsValues) : 0;
    const maxImpressions = impressionsValues.length ? Math.max(...impressionsValues) : 0;
    const minClicks = clicksValues.length ? Math.min(...clicksValues) : 0;
    const maxClicks = clicksValues.length ? Math.max(...clicksValues) : 0;

    return groupedChartData.map((point) => ({
      ...point,
      impressionsDisplay: point.gscAvailable === false ? null : point.impressions,
      clicksDisplay: point.gscAvailable === false ? null : point.clicks,
      impressionsNorm:
        point.gscAvailable === false
          ? null
          : normalizeToZeroHundred(point.impressions, minImpressions, maxImpressions),
      clicksNorm:
        point.gscAvailable === false
          ? null
          : normalizeToZeroHundred(point.clicks, minClicks, maxClicks),
    }));
  }, [groupedChartData]);

  const useNormalizedKeys = normalizedGroupedChartData.length > 0 && !singleMetricMode;
  const chartDataToRender = normalizedGroupedChartData;

  const singleMetricYDomain = useMemo(() => {
    if (!singleMetricMode || groupedChartData.length === 0) return undefined;
    const key = showImpressions ? "impressions" : "clicks";
    const values = groupedChartData
      .filter((point) => point.gscAvailable !== false)
      .map((d) => Number(d[key]) || 0);
    if (values.length === 0) return undefined;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const pad = (max - min) * 0.05 || 1;
    return [Math.max(0, min - pad), max + pad] as [number, number];
  }, [groupedChartData, showImpressions, singleMetricMode]);

  const xAxisTicks12Months = useMemo(() => {
    if (period !== "12 months" || effectiveGroupBy !== "day" || groupedChartData.length === 0) {
      return undefined;
    }
    const ticks: string[] = [];
    let lastMonth = "";
    for (const d of groupedChartData) {
      const month = d.date.split(" ")[0];
      if (month !== lastMonth) {
        lastMonth = month;
        ticks.push(d.bucketKey);
      }
    }
    return ticks.length > 0 ? ticks : undefined;
  }, [effectiveGroupBy, groupedChartData, period]);

  const xAxisTickLabels = useMemo(
    () => new Map(chartDataToRender.map((point) => [point.bucketKey, point.date])),
    [chartDataToRender]
  );

  const chartConfig = useMemo<ChartConfig>(
    () => ({
      impressions: {
        label: showMovingAverage ? "Impressions (7-day average)" : "Impressions",
        color: CHART_SERIES_COLORS.impressions,
      },
      clicks: {
        label: showMovingAverage ? "Clicks (7-day average)" : "Clicks",
        color: CHART_SERIES_COLORS.clicks,
      },
    }),
    [showMovingAverage]
  );

  const handleSortCg = useCallback((column: string) => {
    if (!SORT_KEYS.has(column)) return;
    setCgSort((prev) => ({
      column,
      direction: prev.column === column && prev.direction === "desc" ? "asc" : "desc",
    }));
  }, []);

  const handleSortPages = useCallback((column: string) => {
    if (!SORT_KEYS.has(column)) return;
    setModalPage(0);
    setPageSort((prev) => ({
      column,
      direction: prev.column === column && prev.direction === "desc" ? "asc" : "desc",
    }));
  }, []);

  const contentGroupColumns = useMemo<DataTableColumn[]>(() => {
    const columns: DataTableColumn[] = [
      { key: "key", label: "Content Group", width: "w-[200px]" },
    ];
    if (showImpressions) {
      columns.push({ key: "impressions", label: "Impr.", sortable: true });
    }
    if (showClicks) {
      columns.push({ key: "clicks", label: "Clicks", sortable: true });
    }
    columns.push({ key: "ctr", label: "CTR", sortable: true });
    return columns;
  }, [showClicks, showImpressions]);

  const topPagesColumns = useMemo<DataTableColumn[]>(() => {
    const columns: DataTableColumn[] = [
      { key: "key", label: "Top Pages", width: "w-[180px]" },
    ];
    if (showImpressions) {
      columns.push({ key: "impressions", label: "Impr.", sortable: true });
    }
    if (showClicks) {
      columns.push({ key: "clicks", label: "Clicks", sortable: true });
    }
    columns.push({ key: "ctr", label: "CTR", sortable: true });
    return columns;
  }, [showClicks, showImpressions]);

  const contentGroupModalColumns = useMemo<DataTableColumn[]>(() => {
    const columns: DataTableColumn[] = [{ key: "key", label: "Content Groups" }];
    if (showImpressions) {
      columns.push({ key: "impressions", label: "Impr.", sortable: true });
    }
    if (showClicks) {
      columns.push({ key: "clicks", label: "Clicks", sortable: true });
    }
    columns.push({ key: "ctr", label: "CTR", sortable: true });
    return columns;
  }, [showClicks, showImpressions]);

  const topPagesModalColumns = useMemo<DataTableColumn[]>(() => {
    const columns: DataTableColumn[] = [{ key: "key", label: "Top Page" }];
    if (showImpressions) {
      columns.push({ key: "impressions", label: "Impr.", sortable: true });
    }
    if (showClicks) {
      columns.push({ key: "clicks", label: "Clicks", sortable: true });
    }
    columns.push({ key: "ctr", label: "CTR", sortable: true });
    return columns;
  }, [showClicks, showImpressions]);

  const contentGroupRows = useMemo<DataTableRow[]>(() => {
    const rows = contentGroupsQuery.data?.data?.contentGroups?.rows || [];
    return rows.map((row) => ({
      key: row.name,
      _rawKey: row.key,
      _source: row.source,
      impressions: toCountMetricCell(row.impressions, row.previousImpressions),
      clicks: toCountMetricCell(row.clicks, row.previousClicks),
      ctr: toCtrMetricCell(row.ctr, row.previousCtr),
    }));
  }, [contentGroupsQuery.data]);

  const mapPageRows = useCallback(
    (rows: NonNullable<typeof pagesQuery.data>["data"]["pages"]["rows"]): DataTableRow[] =>
      rows.map((row) => ({
        key: normalizePageForDisplay(row.page),
        _rawKey: row.page,
        impressions: toCountMetricCell(row.impressions, row.previousImpressions),
        clicks: toCountMetricCell(row.clicks, row.previousClicks),
        ctr: toCtrMetricCell(row.ctr, row.previousCtr),
      })),
    []
  );

  const pageRows = useMemo(
    () => mapPageRows(pagesQuery.data?.data?.pages?.rows || []),
    [pagesQuery.data, mapPageRows]
  );

  const expandedPageRows = useMemo(
    () => mapPageRows(expandedPagesQuery.data?.data?.pages?.rows || []),
    [expandedPagesQuery.data, mapPageRows]
  );

  const renderContentGroupLabel = useCallback((row: DataTableRow, value: string) => {
    if (row._source !== "custom") {
      return <span className="truncate">{value}</span>;
    }
    return (
      <>
        <span className="truncate">{value}</span>
        <ContentGroupsIcon className="h-[13px] w-[13px] shrink-0 text-[#2E6A56]" />
      </>
    );
  }, []);

  const contentGroupsEmptyState = useMemo(() => {
    if (!onOpenCustomContentGroups) return "No data available";
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <p className="max-w-[260px] text-sm text-[#737373]">
          No content groups yet. Define custom content groups to start clustering related pages.
        </p>
        <Button
          type="button"
          variant="outline"
          className="h-9 rounded-[8px] border-[#D4D4D4] bg-white px-4 text-[14px] font-medium text-[#0A0A0A]"
          onClick={(event) => {
            event.stopPropagation();
            onOpenCustomContentGroups();
          }}
        >
          Define Content Groups
        </Button>
      </div>
    );
  }, [onOpenCustomContentGroups]);

  if (gate.isResolving) {
    return (
      <div className="p-7 pt-2" role="status">
        <Skeleton className="h-60 w-full" />
        <span className="sr-only">Checking Google Search Console connection</span>
      </div>
    );
  }

  if (gate.isBlocked || (data && !data.connected)) {
    return (
      <div className="p-7 pt-2">
        <Alert className="flex items-center gap-2">
          <Info className="size-4 shrink-0 text-general-muted-foreground" />
          <AlertDescription className="flex flex-1 flex-wrap items-center justify-between gap-3">
            <span>Connect Google Search Console in Settings to view Google AI Visibility.</span>
            <Button variant="outline" size="sm" asChild>
              <Link href="/settings">Open Settings</Link>
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const syncState = data?.syncState;
  const coverage = data?.coverage;
  const isFirstSync = Boolean(
    data &&
      coverage?.current.status === "missing" &&
      (syncState?.status === "queued" || syncState?.status === "in_progress")
  );

  const currentImpressions = data?.totals?.current.impressions ?? 0;
  const previousImpressions = data?.totals?.previous.impressions ?? 0;
  const currentClicks = data?.totals?.current.clicks ?? 0;
  const previousClicks = data?.totals?.previous.clicks ?? 0;
  const currentCtr = data?.totals?.current.ctr ?? null;
  const previousCtr = data?.totals?.previous.ctr ?? null;

  const impressionsChange = getSignedChange(currentImpressions, previousImpressions);
  const clicksChange = getSignedChange(currentClicks, previousClicks);
  const ctrChangePp =
    currentCtr !== null && previousCtr !== null
      ? Number(((currentCtr - previousCtr) * 100).toFixed(1))
      : undefined;

  const hasChartData = chartDataToRender.some((point) => point.gscAvailable !== false);

  const legendItems = [
    ...(showImpressions
      ? [
          {
            key: "impressions",
            label: "Impressions",
            icon: <Eye className="h-6 w-6" />,
            color: CHART_SERIES_COLORS.impressions,
            value: formatNumber(currentImpressions),
            change: impressionsChange,
            checked: true,
          },
        ]
      : []),
    ...(showClicks
      ? [
          {
            key: "clicks",
            label: "Clicks",
            icon: <MousePointerClick className="h-6 w-6 rotate-90" />,
            color: CHART_SERIES_COLORS.clicks,
            value: formatNumber(currentClicks),
            change: clicksChange,
            checked: true,
          },
        ]
      : []),
  ];

  return (
    <section
      className="flex min-w-0 flex-col gap-3 px-7 pb-10 pt-2"
      aria-label="Google AI Visibility"
    >
      {summaryQuery.isError && (
        <Alert variant="destructive" className="flex items-center gap-2" role="alert">
          <AlertCircle className="size-4 shrink-0" />
          <AlertDescription className="flex flex-1 flex-wrap items-center justify-between gap-3">
            <span>Unable to load Google AI Visibility. Try again.</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void summaryQuery.refetch()}
              disabled={summaryQuery.isFetching}
            >
              {summaryQuery.isFetching && <Loader2 className="size-4 animate-spin" />}
              {summaryQuery.isFetching ? "Retrying…" : "Try again"}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {syncState?.reconnectRequired && (
        <Alert variant="destructive" className="flex items-center gap-2" role="alert">
          <AlertCircle className="size-4 shrink-0" />
          <AlertDescription className="flex flex-1 flex-wrap items-center justify-between gap-3">
            <span>Reconnect Google Search Console in Settings to resume updates.</span>
            <Button variant="outline" size="sm" asChild>
              <Link href="/settings">Open Settings</Link>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {isFirstSync && (
        <Alert className="flex items-center gap-2" role="status">
          <Loader2 className="size-4 shrink-0 animate-spin text-general-muted-foreground" />
          <AlertDescription>Syncing Google AI Visibility data…</AlertDescription>
        </Alert>
      )}

      {summaryQuery.isLoading ? (
        <div
          className="grid grid-cols-1 sm:grid-cols-3 bg-white p-2 rounded-lg border border-general-border"
          role="status"
          aria-label="Loading metrics"
        >
          {[0, 1, 2].map((idx) => (
            <MetricCard key={idx} isLoading />
          ))}
        </div>
      ) : (
        data &&
        !isFirstSync && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 bg-white p-2 rounded-lg border border-general-border">
              <MetricCard
                label="Impressions"
                value={formatNumber(currentImpressions)}
                change={impressionsChange}
                changeUnit="%"
              />
              <MetricCard
                label="Clicks"
                value={formatNumber(currentClicks)}
                change={clicksChange}
                changeUnit="%"
              />
              <MetricCard
                label="CTR"
                value={formatCtr(currentCtr)}
                change={ctrChangePp}
                changeUnit={ctrChangePp !== undefined ? "pp" : undefined}
              />
            </div>

            <div className="relative rounded-lg overflow-hidden bg-white border border-general-border min-h-[320px] p-3 pr-8 flex flex-col min-w-0">
              {hasChartData ? (
                <>
                  <div className="mb-3 flex shrink-0 flex-wrap items-start justify-between gap-2">
                    <ChartLegend
                      variant="box"
                      showToggle={false}
                      items={legendItems}
                    />
                    <ChartOverlayToggle
                      icon={ChartSpline}
                      label="7-day moving average"
                      active={showMovingAverage}
                      disabled={effectiveGroupBy !== "day"}
                      disabledReason="The 7-day moving average is available in Day view"
                      onToggle={setMovingAverageOn}
                      activeIconClassName="text-primary"
                    />
                  </div>

                  <div className="relative h-[242px]">
                    <ChartContainer
                      config={chartConfig}
                      className={ANALYTICS_CHART_STYLE.containerClassName}
                    >
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={chartDataToRender}
                          margin={ANALYTICS_CHART_STYLE.margin}
                        >
                          <defs>
                            <linearGradient
                              id={`${chartId}-fillImpressions`}
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop offset="0%" stopColor="#6b7280" stopOpacity={0.2} />
                              <stop offset="100%" stopColor="#6b7280" stopOpacity={0.02} />
                            </linearGradient>
                            <linearGradient
                              id={`${chartId}-fillClicks`}
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop offset="0%" stopColor="#2563eb" stopOpacity={0.2} />
                              <stop offset="100%" stopColor="#2563eb" stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            strokeDasharray={ANALYTICS_CHART_STYLE.gridDasharray}
                            stroke={ANALYTICS_CHART_STYLE.gridStroke}
                            vertical={false}
                          />
                          <XAxis
                            dataKey="bucketKey"
                            tickFormatter={(value) =>
                              xAxisTickLabels.get(String(value)) || String(value)
                            }
                            tickLine={false}
                            axisLine={false}
                            tick={ANALYTICS_CHART_STYLE.tick}
                            tickMargin={ANALYTICS_CHART_STYLE.tickMargin}
                            ticks={xAxisTicks12Months}
                            interval={
                              xAxisTicks12Months
                                ? 0
                                : chartDataToRender.length <= 7
                                  ? 0
                                  : chartDataToRender.length <= 14
                                    ? 1
                                    : chartDataToRender.length <= 30
                                      ? Math.floor(chartDataToRender.length / 8)
                                      : chartDataToRender.length <= 90
                                        ? Math.floor(chartDataToRender.length / 10)
                                        : Math.floor(chartDataToRender.length / 12)
                            }
                          />
                          <YAxis
                            yAxisId="left"
                            orientation="left"
                            hide
                            width={0}
                            domain={useNormalizedKeys ? [0, 100] : singleMetricYDomain}
                          />
                          <ChartTooltip
                            content={({ active, payload, label }) => {
                              if (!active || !payload?.length) return null;
                              const point = payload[0]?.payload as
                                | GroupedAnalyticsChartPoint
                                | undefined;
                              return (
                                <AnalyticsChartTooltip
                                  label={point?.rangeLabel || label}
                                  context={point?.rangeContextLabel}
                                  badges={
                                    showMovingAverage && (
                                      <span className="shrink-0 rounded-sm bg-general-secondary px-2 py-0.5 text-[10px] font-medium leading-4 text-general-muted-foreground">
                                        7-day average
                                      </span>
                                    )
                                  }
                                >
                                  {showImpressions && point?.gscAvailable !== false && (
                                    <div className="flex items-center justify-between gap-4">
                                      <p className="flex items-center gap-2 text-[#6b7280]">
                                        <span className="h-2 w-2 rounded-full bg-[#6b7280]" />
                                        Impressions
                                      </p>
                                      <span className="font-medium text-general-foreground">
                                        {formatChartMetricValue(point?.impressions)}
                                      </span>
                                    </div>
                                  )}
                                  {showClicks && point?.gscAvailable !== false && (
                                    <div className="flex items-center justify-between gap-4">
                                      <p className="flex items-center gap-2 text-[#2563eb]">
                                        <span className="h-2 w-2 rounded-full bg-[#2563eb]" />
                                        Clicks
                                      </p>
                                      <span className="font-medium text-general-foreground">
                                        {formatChartMetricValue(point?.clicks)}
                                      </span>
                                    </div>
                                  )}
                                </AnalyticsChartTooltip>
                              );
                            }}
                          />
                          {showImpressions && (
                            <Area
                              type="linear"
                              dataKey={
                                useNormalizedKeys ? "impressionsNorm" : "impressionsDisplay"
                              }
                              yAxisId="left"
                              stroke="#6b7280"
                              fill={`url(#${chartId}-fillImpressions)`}
                              strokeWidth={ANALYTICS_CHART_STYLE.strokeWidth}
                              name={
                                showMovingAverage
                                  ? "Impressions (7-day average)"
                                  : "Impressions"
                              }
                            />
                          )}
                          {showClicks && (
                            <Area
                              type="linear"
                              dataKey={useNormalizedKeys ? "clicksNorm" : "clicksDisplay"}
                              yAxisId="left"
                              stroke="#2563eb"
                              fill={`url(#${chartId}-fillClicks)`}
                              strokeWidth={ANALYTICS_CHART_STYLE.strokeWidth}
                              name={showMovingAverage ? "Clicks (7-day average)" : "Clicks"}
                            />
                          )}
                        </AreaChart>
                      </ResponsiveContainer>
                    </ChartContainer>
                  </div>
                </>
              ) : (
                <div className="flex flex-1 items-center justify-center min-h-[240px] text-muted-foreground text-sm">
                  No data available for this period.
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <DataTable
                title="Content Group"
                titleTooltip="Content people are seeing"
                inlineHeader
                showTabs
                tabs={TABLE_TABS}
                activeTab={cgFilter}
                onTabChange={(value) => setCgFilter(value as GscAiTableFilter)}
                columns={contentGroupColumns}
                data={contentGroupRows}
                isLoading={contentGroupsQuery.isLoading}
                hasData={contentGroupRows.length > 0}
                emptyState={contentGroupsEmptyState}
                sortConfig={cgSort}
                onSort={handleSortCg}
                onArrowClick={() => setExpanded("content_groups")}
                onRowClick={
                  onSelectFilter
                    ? (row) => {
                        const rawKey = String(row._rawKey || row.key || "");
                        if (!rawKey) return;
                        onSelectFilter({
                          dimension: "content_group",
                          operator: "equals",
                          expression: rawKey,
                          source: row._source === "custom" ? "custom" : "default",
                        });
                      }
                    : undefined
                }
                maxRows={10}
                dynamicFirstColumn
                renderFirstColumn={renderContentGroupLabel}
              />

              <DataTable
                icon={<></>}
                title="Top Pages"
                titleTooltip="Content people are seeing"
                inlineHeader
                showTabs
                tabs={TABLE_TABS}
                activeTab={pageFilter}
                onTabChange={(value) => {
                  setModalPage(0);
                  setPageFilter(value as GscAiTableFilter);
                }}
                firstColumnTruncate="max-w-[300px]"
                columns={topPagesColumns}
                data={pageRows}
                isLoading={pagesQuery.isLoading}
                hasData={pageRows.length > 0}
                sortConfig={pageSort}
                onSort={handleSortPages}
                onArrowClick={() => {
                  setModalPage(0);
                  setExpanded("pages");
                }}
                onRowClick={
                  onSelectFilter
                    ? (row) => {
                        const rawKey = String(row._rawKey || row.key || "");
                        if (!rawKey) return;
                        onSelectFilter({
                          dimension: "page",
                          operator: "equals",
                          expression: rawKey,
                        });
                      }
                    : undefined
                }
                maxRows={10}
                dynamicFirstColumn
              />
            </div>

            <DataTableModal
              open={expanded !== null}
              onOpenChange={(open) => {
                if (!open) setExpanded(null);
              }}
              title={expanded === "content_groups" ? "Content people are seeing" : "Top Pages"}
              icon={<Eye className="h-4 w-4" />}
              tabs={MODAL_TABS}
              activeTab={expanded === "content_groups" ? cgFilter : pageFilter}
              onTabChange={(value) => {
                if (expanded === "content_groups") {
                  setCgFilter(value as GscAiTableFilter);
                } else {
                  setModalPage(0);
                  setPageFilter(value as GscAiTableFilter);
                }
              }}
              columns={
                expanded === "content_groups"
                  ? contentGroupModalColumns
                  : topPagesModalColumns
              }
              data={expanded === "content_groups" ? contentGroupRows : expandedPageRows}
              sortConfig={expanded === "content_groups" ? cgSort : pageSort}
              onSort={expanded === "content_groups" ? handleSortCg : handleSortPages}
              onRowClick={
                onSelectFilter
                  ? (row) => {
                      const rawKey = String(row._rawKey || row.key || "");
                      if (!rawKey) return;
                      if (expanded === "content_groups") {
                        onSelectFilter({
                          dimension: "content_group",
                          operator: "equals",
                          expression: rawKey,
                          source: row._source === "custom" ? "custom" : "default",
                        });
                      } else {
                        onSelectFilter({
                          dimension: "page",
                          operator: "equals",
                          expression: rawKey,
                        });
                      }
                      setExpanded(null);
                    }
                  : undefined
              }
              renderFirstColumn={
                expanded === "content_groups" ? renderContentGroupLabel : undefined
              }
              isLoading={
                expanded === "content_groups"
                  ? contentGroupsQuery.isFetching
                  : expandedPagesQuery.isFetching
              }
              dynamicFirstColumn
              pagination={
                expanded === "pages"
                  ? {
                      rowCount:
                        expandedPagesQuery.data?.data?.pages?.totalCount ??
                        pagesQuery.data?.data?.pages?.totalCount ??
                        0,
                      page: modalPage,
                      pageSize: modalPageSize,
                      onPageChange: setModalPage,
                      onPageSizeChange: (size) => {
                        setModalPage(0);
                        setModalPageSize(size);
                      },
                    }
                  : undefined
              }
            />
          </>
        )
      )}
    </section>
  );
}
