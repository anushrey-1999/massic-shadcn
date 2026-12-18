"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/hooks/use-api";
import { useGoogleDataGate } from "@/hooks/use-business-connections";
import type { TimePeriodValue } from "@/utils/analytics-period";
import type { AnalyticsComparisonMode } from "@/utils/analytics-comparison";
import type { DeepdiveApiFilter } from "@/hooks/use-organic-deepdive-filters";

export type GscAiSurface = "web";
export type GscAiSortKey = "impressions" | "clicks" | "ctr";
export type GscAiTableFilter = "all" | "growing" | "decaying";

export interface GscAiCoverageSummary {
  status: "complete" | "partial" | "missing";
  expectedDays: number;
  coveredDays: number;
  hasPreFloorDates: boolean;
  effectiveStart: string | null;
  effectiveEnd: string | null;
}

export interface GscAiSyncState {
  status: "not_connected" | "queued" | "in_progress" | "completed" | "error" | "reconnect_required";
  reconnectRequired: boolean;
  isStale: boolean;
  lastSyncedAt: string | null;
  backfillCompletedThrough: string | null;
  lastErrorCode: string | null;
}

export interface GscAiTotals {
  current: {
    clicks: number;
    impressions: number;
    ctr: number | null;
  };
  previous: {
    clicks: number;
    impressions: number;
    ctr: number | null;
  };
  changes: {
    clicksPct: number | null;
    impressionsPct: number | null;
    ctrPp: number | null;
  };
}

export interface GscAiSeriesPoint {
  date: string;
  available: boolean;
  clicks: number | null;
  impressions: number | null;
  ctr: number | null;
  previousDate: string | null;
  previousAvailable: boolean;
  previousClicks: number | null;
  previousImpressions: number | null;
}

export interface GscAiPageRow {
  page: string;
  clicks: number;
  impressions: number;
  ctr: number | null;
  previousClicks: number;
  previousImpressions: number;
  previousCtr: number | null;
  clicksChangePct: number | null;
  impressionsChangePct: number | null;
  ctrChangePp: number | null;
}

export interface GscAiContentGroupRow {
  key: string;
  name: string;
  source: "custom" | "default";
  clicks: number;
  impressions: number;
  ctr: number | null;
  previousClicks: number;
  previousImpressions: number;
  previousCtr: number | null;
  clicksChangePct: number | null;
  impressionsChangePct: number | null;
  ctrChangePp: number | null;
}

export interface GscAiVisibilityData {
  connected: boolean;
  surface: GscAiSurface;
  propertyId: string | null;
  unavailableBefore: string;
  ranges: {
    current: { start: string; end: string };
    previous: { start: string; end: string };
    effectiveCurrent: { from: string; to: string } | null;
    effectivePrevious: { from: string; to: string } | null;
  };
  coverage: {
    current: GscAiCoverageSummary;
    previous: GscAiCoverageSummary;
    comparisonComplete: boolean;
  };
  syncState: GscAiSyncState;
  totalsSource: "daily" | "page_filtered";
  totals: GscAiTotals | null;
  series: GscAiSeriesPoint[];
  pages: {
    rows: GscAiPageRow[];
    totalCount: number;
    offset: number;
    limit: number;
  };
  contentGroups: {
    rows: GscAiContentGroupRow[];
    mode: "custom" | "default";
  };
}

interface GscAiVisibilityResponse {
  success: boolean;
  data: GscAiVisibilityData;
  error?: string;
}

export interface UseGscAiVisibilityParams {
  businessUniqueId: string | null;
  period: TimePeriodValue;
  comparisonMode?: AnalyticsComparisonMode;
  surface?: GscAiSurface;
  filters?: DeepdiveApiFilter[];
  search?: string;
  tableFilter?: GscAiTableFilter;
  sortBy?: GscAiSortKey;
  sortDirection?: "asc" | "desc";
  offset?: number;
  limit?: number;
  include?: Array<"summary" | "pages" | "content_groups">;
  enabled?: boolean;
}

export function useGscAiVisibility({
  businessUniqueId,
  period,
  comparisonMode = "previous_period",
  surface = "web",
  filters = [],
  search = "",
  tableFilter = "all",
  sortBy = "impressions",
  sortDirection = "desc",
  offset = 0,
  limit = 10,
  include,
  enabled = true,
}: UseGscAiVisibilityParams) {
  const gate = useGoogleDataGate(businessUniqueId, "gsc");

  const query = useQuery<GscAiVisibilityResponse, Error>({
    queryKey: [
      "gsc-ai-visibility",
      businessUniqueId,
      period,
      comparisonMode,
      surface,
      filters,
      search,
      tableFilter,
      sortBy,
      sortDirection,
      offset,
      limit,
      include ?? "all",
    ],
    queryFn: async () => {
      const response = await api.post<GscAiVisibilityResponse>(
        "/analytics/gsc/ai-visibility",
        "node",
        {
          businessUniqueId,
          period,
          comparisonMode,
          surface,
          filters,
          search: search || undefined,
          tableFilter,
          sortBy,
          sortDirection,
          offset,
          limit,
          include,
        }
      );
      if (!response.success) {
        throw new Error(response.error || "Unable to load Google AI Visibility report.");
      }
      return response;
    },
    enabled: Boolean(enabled && gate.enabled && businessUniqueId),
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 15,
    retry: 1,
  });

  return {
    ...query,
    gate,
  };
}
