"use client";

import { type ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  AnalyticsDisplayMenu,
  AnalyticsFilterMenu,
  AnalyticsNavigationMenu,
  DATA_READY_TOOLTIP,
  type AnalyticsKeywordScope,
} from "@/components/molecules/analytics/AnalyticsHeaderActions";
import { type AnalyticsMetricKey } from "@/utils/analytics-metrics";

const TAB_TRIGGER_CLASS =
  "text-general-foreground h-auto min-h-8 min-w-[72px] flex-1 gap-2 rounded-[10px] px-4 py-[5.5px] text-sm leading-[1.5] font-medium tracking-[0.07px] data-[state=active]:bg-white data-[state=active]:shadow-[0px_1px_2px_-1px_rgba(0,0,0,0.1),0px_1px_3px_0px_rgba(0,0,0,0.1)]";

export type AnalyticsScope = "all" | "organic" | "ai";

interface AnalyticsToolbarProps {
  scope: AnalyticsScope;
  onScopeChange: (value: string) => void;
  /** GA4 page-path scope, shown as a status badge once ingestion has settled. */
  ga4ScopePath?: string | null;
  ga4ScopeTitle?: string;

  periodSelector: ReactNode;
  periodTooltip?: string;
  /** Active deepdive filter chips, rendered as part of the viewing tier. */
  filterChips?: ReactNode;

  onPrimaryDrivers: () => void;
  onMonitoring?: () => void;
  onViewReports?: () => void;
  onCampaignTracking?: () => void;
  onIndexing: () => void;
  onSmartSitemap: () => void;
  onContentGroups: () => void;
  primaryDriversDisabled?: boolean;
  monitoringDisabled?: boolean;
  reportsDisabled?: boolean;
  indexingDisabled?: boolean;
  smartSitemapDisabled?: boolean;
  contentGroupsDisabled?: boolean;

  keywordScope: AnalyticsKeywordScope;
  onKeywordScopeChange: (value: AnalyticsKeywordScope) => void;
  showKeywordScope?: boolean;

  metricKeys: readonly AnalyticsMetricKey[];
  metricLabels?: Partial<Record<AnalyticsMetricKey, string>>;
  visibleLines: Record<string, boolean>;
  onLineToggle: (key: AnalyticsMetricKey, checked: boolean) => void;

  /** Search Console is importing or GA4 is blocked — disables shared data actions. */
  isIngestionActive?: boolean;
  /** The tab's dataset is unavailable — blocks the period and display controls. */
  isDataBlocked?: boolean;
  showDisplay?: boolean;
}

/**
 * Single-row analytics header. Scope and the primary action sit on the left;
 * period, filters, display, and overflow navigation sit on the right.
 */
export function AnalyticsToolbar({
  scope,
  onScopeChange,
  ga4ScopePath,
  ga4ScopeTitle,
  periodSelector,
  periodTooltip = "Period and grouping",
  filterChips,
  onPrimaryDrivers,
  onMonitoring,
  onViewReports,
  onCampaignTracking,
  onIndexing,
  onSmartSitemap,
  onContentGroups,
  primaryDriversDisabled = false,
  monitoringDisabled = false,
  reportsDisabled = false,
  indexingDisabled = false,
  smartSitemapDisabled = false,
  contentGroupsDisabled = false,
  keywordScope,
  onKeywordScopeChange,
  showKeywordScope = true,
  metricKeys,
  metricLabels,
  visibleLines,
  onLineToggle,
  isIngestionActive = false,
  isDataBlocked = false,
  showDisplay = true,
}: AnalyticsToolbarProps) {
  return (
    <div className="w-full max-w-[1224px] px-7">
      <div className="flex flex-wrap items-center justify-between gap-4 py-2.5">
        <div className="flex flex-wrap min-w-0 items-center gap-4">
          <Tabs className="gap-0" value={scope} onValueChange={onScopeChange}>
            <TabsList className="h-auto rounded-[12px] bg-general-border p-1">
              <TabsTrigger value="all" className={TAB_TRIGGER_CLASS}>
                All
              </TabsTrigger>
              <TabsTrigger value="organic" className={TAB_TRIGGER_CLASS}>
                Organic
              </TabsTrigger>
              <TabsTrigger value="ai" className={TAB_TRIGGER_CLASS}>
                AI
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <div
            className="flex h-10 items-stretch px-0.5"
            aria-hidden="true"
          >
            <div className="bg-general-border w-px" />
          </div>
          {ga4ScopePath ? (
            <Badge
              variant="outline"
              className="max-w-[180px] gap-1.5 border-general-border bg-general-secondary font-medium text-general-foreground"
              title={ga4ScopeTitle}
            >
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              <span className="truncate">GA4 · {ga4ScopePath}</span>
            </Badge>
          ) : null}
          <Tooltip key={scope}>
            <TooltipTrigger asChild>
              <span
                className={isIngestionActive ? "inline-flex cursor-not-allowed" : "inline-flex"}
                tabIndex={isIngestionActive ? 0 : undefined}
              >
                <Button
                  size="sm"
                  className="h-auto min-h-10 shrink-0 rounded-[8px] px-6 py-[9.5px] text-sm leading-[1.5] font-medium tracking-[0.07px]"
                  onClick={onPrimaryDrivers}
                  disabled={primaryDriversDisabled || isIngestionActive}
                  style={isIngestionActive ? { pointerEvents: "none" } : undefined}
                >
                  What&apos;s Happening?
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={8}>
              {isIngestionActive
                ? DATA_READY_TOOLTIP
                : "What changed in your traffic and why"}
            </TooltipContent>
          </Tooltip>
          {onMonitoring ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className={isIngestionActive ? "inline-flex cursor-not-allowed" : "inline-flex"}>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-auto min-h-10 shrink-0 rounded-[8px] px-4 py-[9.5px] text-sm leading-[1.5] font-medium tracking-[0.07px]"
                    onClick={onMonitoring}
                    disabled={monitoringDisabled || isIngestionActive}
                    style={isIngestionActive ? { pointerEvents: "none" } : undefined}
                  >
                    Monitoring
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={8}>
                {isIngestionActive
                  ? DATA_READY_TOOLTIP
                  : "Daily performance monitoring: alerts, metrics and notifications"}
              </TooltipContent>
            </Tooltip>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <Tooltip>
            <TooltipTrigger asChild>
              <div
                className={isDataBlocked
                  ? "inline-flex cursor-not-allowed items-center [&_button]:pointer-events-none"
                  : "inline-flex cursor-pointer items-center"}
                tabIndex={isDataBlocked ? 0 : undefined}
              >
                {periodSelector}
              </div>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={8}>
              {isDataBlocked ? DATA_READY_TOOLTIP : periodTooltip}
            </TooltipContent>
          </Tooltip>
          {showKeywordScope ? (
            <AnalyticsFilterMenu
              keywordScope={keywordScope}
              onKeywordScopeChange={onKeywordScopeChange}
              disabled={isIngestionActive}
            />
          ) : null}
          {showDisplay && <AnalyticsDisplayMenu
            metricKeys={metricKeys}
            metricLabels={metricLabels}
            visibleLines={visibleLines}
            onLineToggle={onLineToggle}
            linesLocked={scope === "all"}
            disabled={isDataBlocked}
          />}
          <AnalyticsNavigationMenu
            onViewReports={onViewReports}
            onCampaignTracking={onCampaignTracking}
            onIndexing={onIndexing}
            onSmartSitemap={onSmartSitemap}
            onContentGroups={onContentGroups}
            reportsDisabled={reportsDisabled || isIngestionActive}
            indexingDisabled={indexingDisabled}
            smartSitemapDisabled={smartSitemapDisabled}
            contentGroupsDisabled={contentGroupsDisabled}
          />
        </div>
      </div>

      {filterChips ? <div className="pb-2">{filterChips}</div> : null}
    </div>
  );
}
