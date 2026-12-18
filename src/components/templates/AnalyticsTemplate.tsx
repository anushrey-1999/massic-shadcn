"use client";

import { useState, useEffect, useMemo, useCallback, startTransition } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Loader2, RefreshCw, Settings2 } from "lucide-react";
import {
  OrganicPerformanceSection,
} from "@/components/organisms/analytics/OrganicPerformanceSection";
import { AnalyticsToolbar, type AnalyticsScope } from "@/components/organisms/analytics/AnalyticsToolbar";
import { AITrafficSection } from "@/components/organisms/analytics/AITrafficSection";
import { GoogleAiVisibilitySection } from "@/components/organisms/analytics/GoogleAiVisibilitySection";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  PeriodSelector,
  PrimaryDriversSheet,
  type AnalyticsGroupBy,
  type AnalyticsKeywordScope,
} from "../molecules/analytics";
import { PageHeader } from "@/components/molecules/PageHeader";
import { type TimePeriodValue } from "@/hooks/use-gsc-analytics";
import { useBusinessStore } from "@/store/business-store";
import DiscoveryPerformanceSection from "@/components/organisms/analytics/DiscoveryPerformanceSection";
import { LocalSearchSection } from "@/components/organisms/analytics/LocalSearchSection";
import SourcesSection from "@/components/organisms/analytics/SourcesSection";
import ConversionSection from "@/components/organisms/analytics/ConversionSection";
import ConversionOverviewSection from "@/components/organisms/analytics/ConversionOverviewSection";
import type { AnalyticsComparisonMode } from "@/utils/analytics-comparison";
import { Button } from "@/components/ui/button";
import { useBusinessProfileById } from "@/hooks/use-business-profiles";
import { useBusinessConnections } from "@/hooks/use-business-connections";
import { PlanModal } from "@/components/molecules/settings/PlanModal";
import { useEntitlementGate } from "@/hooks/use-entitlement-gate";
import { usePrefetchAnalyticsPages } from "@/hooks/use-prefetch-analytics-pages";
import { useStrategy } from "@/hooks/use-strategy";
import { cn } from "@/lib/utils";
import { campaignLocationOptions } from "@/lib/campaign-impact";
import {
  useOrganicDeepdiveFilters,
  type DeepdiveKeywordScope,
  type DeepdiveFilter,
} from "@/hooks/use-organic-deepdive-filters";
import { OrganicDeepdiveHeader } from "@/components/organisms/organic-deepdive/OrganicDeepdiveHeader";
import { getFallbackAnalyticsGrouping } from "@/utils/analytics-chart-grouping";
import { CustomContentGroupsModal } from "@/components/molecules/analytics/CustomContentGroupsModal";
import { useGscIngestionStatus } from "@/hooks/use-gsc-ingestion-status";
import {
  type Ga4IngestionStatus,
  useGa4Scope,
} from "@/hooks/use-ga4-scope";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { captureCampaignImpactEvent } from "@/lib/analytics/posthog-client";
import { ALL_TAB_METRIC_KEYS, CHART_LINE_KEYS } from "@/utils/analytics-metrics";
import { useIsFreeBusinessAccount } from "@/hooks/use-is-free-business-account";
import { isFreeBusinessRoute } from "@/lib/business-navigation";
import {
  FreeBusinessConnectionsDialog,
  useFreeBusinessConnectionsDialog,
} from "@/components/organisms/signup/FreeBusinessConnectionsDialog";
import { FreeBusinessConnectionState } from "@/components/organisms/signup/FreeBusinessConnectionState";
import {
  GoogleSourceGate,
  GoogleSourceEmptyState,
  GoogleSourceGateProvider,
  GoogleSourceNotices,
} from "@/components/molecules/analytics/GoogleSourceGate";
import { GOOGLE_SOURCE_ORDER } from "@/lib/google-sources";
import { Loader } from "@/components/ui/loader";

const ALL_GROUP_BY_OPTIONS: AnalyticsGroupBy[] = ["day", "week", "month"];

function formatIngestionStage(stage: string | null | undefined): string {
  if (!stage) return "Preparing Analytics data";
  return stage
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function analyticsScopeLabel(path: string | null | undefined): string {
  return path ? `Landing pages under ${path}` : "Whole GA4 property";
}

interface Ga4IngestionPanelProps {
  status: Ga4IngestionStatus;
  stage?: string | null;
  progress?: number | null;
  error?: string | null;
  retryError?: string | null;
  isRetrying: boolean;
  canRetry: boolean;
  onRetry: () => void;
  onEditScope: () => void;
}

function Ga4IngestionPanel({
  status,
  stage,
  progress,
  error,
  retryError,
  isRetrying,
  canRetry,
  onRetry,
  onEditScope,
}: Ga4IngestionPanelProps) {
  const failed = status === "failed";
  const title =
    status === "queued"
      ? "Analytics reimport is queued"
      : failed
        ? "Analytics import failed"
        : "Analytics data is being imported";

  return (
    <div className="p-7">
      <Alert
        variant={failed ? "destructive" : "info"}
        className="min-h-[240px] p-6"
        aria-live="polite"
      >
        <div className="flex h-full flex-col justify-between gap-6">
          <div className="flex items-start gap-4">
            {failed ? (
              <AlertCircle className="mt-0.5 size-6 shrink-0" aria-hidden="true" />
            ) : (
              <Loader2 className="mt-0.5 size-6 shrink-0 animate-spin" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1">
              <AlertTitle className="text-lg">{title}</AlertTitle>
              <AlertDescription className="mt-2 max-w-3xl">
                {failed
                  ? error || "Massic could not finish importing the selected GA4 data scope."
                  : "Analytics is temporarily unavailable while Massic replaces the dataset. Google Search Console data and generated reports are unaffected."}
              </AlertDescription>

              {!failed ? (
                <div className="mt-6 max-w-2xl">
                  <div className="mb-2 flex items-center justify-between gap-4 text-sm">
                    <span className="font-medium">{formatIngestionStage(stage)}</span>
                    {progress !== null && progress !== undefined ? (
                      <span>{Math.round(progress)}%</span>
                    ) : (
                      <span className="text-muted-foreground">Waiting for progress</span>
                    )}
                  </div>
                  <div
                    className="h-2 overflow-hidden rounded-full bg-general-border"
                    role="progressbar"
                    aria-label="GA4 import progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progress ?? undefined}
                    aria-valuetext={
                      progress === null || progress === undefined
                        ? formatIngestionStage(stage)
                        : undefined
                    }
                  >
                    <div
                      className={cn(
                        "h-full rounded-full bg-primary transition-[width]",
                        (progress === null || progress === undefined) && "w-1/4 animate-pulse"
                      )}
                      style={
                        progress !== null && progress !== undefined
                          ? { width: `${progress}%` }
                          : undefined
                      }
                    />
                  </div>
                </div>
              ) : null}

              {retryError ? (
                <p className="mt-4 text-sm text-destructive">{retryError}</p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {failed && canRetry ? (
              <Button type="button" onClick={onRetry} disabled={isRetrying}>
                {isRetrying ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="size-4" aria-hidden="true" />
                )}
                {isRetrying ? "Queuing retry…" : "Retry import"}
              </Button>
            ) : null}
            <Button type="button" variant="outline" onClick={onEditScope} disabled={isRetrying}>
              <Settings2 className="size-4" aria-hidden="true" />
              Edit scope
            </Button>
          </div>
        </div>
      </Alert>
    </div>
  );
}

function normalizeBrandTerms(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((term) => String(term || "").trim())
      .filter(Boolean);
  }

  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed
          .map((term) => String(term || "").trim())
          .filter(Boolean);
      }
    } catch {
      return raw
        .split(",")
        .map((term) => term.trim())
        .filter(Boolean);
    }
  }

  return [];
}

type AiSubTab = "google-ai" | "ai-traffic";

function parseAnalyticsUrlTabs(tabParam: string | null): {
  scope: AnalyticsScope;
  aiSubTab: AiSubTab;
} {
  if (tabParam === "ai-traffic") {
    return { scope: "ai", aiSubTab: "ai-traffic" };
  }
  if (tabParam === "ai") {
    return { scope: "ai", aiSubTab: "google-ai" };
  }
  if (tabParam === "organic") {
    return { scope: "organic", aiSubTab: "google-ai" };
  }
  return { scope: "all", aiSubTab: "google-ai" };
}

export function AnalyticsTemplate() {
  const searchParams = useSearchParams();
  const initialTabs = parseAnalyticsUrlTabs(searchParams.get("tab"));
  const [selectedPeriod, setSelectedPeriod] =
    useState<TimePeriodValue>("3 months");
  const [comparisonMode, setComparisonMode] = useState<AnalyticsComparisonMode>("previous_period");
  const [selectedTab, setSelectedTab] = useState<AnalyticsScope>(initialTabs.scope);
  const [aiSubTab, setAiSubTab] = useState<AiSubTab>(initialTabs.aiSubTab);
  const isAiTab = selectedTab === "ai";
  const isGoogleAiView = isAiTab && aiSubTab === "google-ai";
  const isAiTrafficView = isAiTab && aiSubTab === "ai-traffic";
  const ga4TrafficScope = selectedTab === "organic" ? "organic" : "all";
  const [groupBy, setGroupBy] = useState<AnalyticsGroupBy>("day");
  const [availableGroupByOptions, setAvailableGroupByOptions] =
    useState<AnalyticsGroupBy[]>(ALL_GROUP_BY_OPTIONS);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [customContentGroupsOpen, setCustomContentGroupsOpen] = useState(false);
  const [primaryDriversOpen, setPrimaryDriversOpen] = useState(false);
  const { open: connectionsOpen, onOpenChange: setConnectionsOpen } =
    useFreeBusinessConnectionsDialog();
  const [showDeferredSections, setShowDeferredSections] = useState(false);
  const [visibleLines, setVisibleLines] = useState<Record<string, boolean>>({
    impressions: true,
    clicks: true,
    sessions: true,
    goals: true,
  });
  const overviewVisibleLines =
    selectedTab === "all"
      ? { impressions: false, clicks: false, sessions: true, goals: true }
      : visibleLines;

  const [aiVisibleLines, setAiVisibleLines] = useState<Record<string, boolean>>({ clicks: true, sessions: false });
  const handleAILineToggle = useCallback((key: string, checked: boolean) => {
    setAiVisibleLines((current) => {
      if (!checked && Object.values(current).filter(Boolean).length <= 1) return current;
      return { ...current, [key]: checked };
    });
  }, []);

  const [gscAiVisibleLines, setGscAiVisibleLines] = useState<Record<string, boolean>>({
    impressions: true,
    clicks: true,
  });
  const handleGscAiLineToggle = useCallback((key: string, checked: boolean) => {
    setGscAiVisibleLines((current) => {
      if (!checked && Object.values(current).filter(Boolean).length <= 1) return current;
      return { ...current, [key]: checked };
    });
  }, []);

  const handleChartLineToggle = useCallback((key: string, checked: boolean) => {
    setVisibleLines((prev) => {
      const checkedCount = Object.values(prev).filter(Boolean).length;
      if (!checked && checkedCount <= 1) return prev;
      return { ...prev, [key]: checked };
    });
  }, []);

  const pathname = usePathname();
  const router = useRouter();
  const profiles = useBusinessStore((state) => state.profiles);

  const { businessId, businessProfile } = useMemo(() => {
    const match = pathname.match(/^\/business\/([^/]+)/);
    if (!match)
      return { businessId: null as string | null, businessProfile: null };

    const id = match[1];
    const profile = profiles.find((p) => p.UniqueId === id);
    return { businessId: id, businessProfile: profile || null };
  }, [pathname, profiles]);

  const { profileData, profileDataLoading } = useBusinessProfileById(businessId);
  const { isIngestionActive: isGscIngestionActive } = useGscIngestionStatus(profileData as any);
  const profileGa4Status =
    ((profileData as any)?.Ga4IngestionStatus ??
      (businessProfile as any)?.Ga4IngestionStatus ??
      null) as Ga4IngestionStatus;
  const isBusinessActive =
    ((profileData as any)?.IsActive ?? (businessProfile as any)?.IsActive) !== false;
  const connections = useBusinessConnections(businessId);
  const { isGa4Connected } = connections;
  const isFreeBusinessAccount = useIsFreeBusinessAccount();
  const hasAnyGoogleConnection =
    connections.isGscConnected ||
    connections.isGa4Connected ||
    connections.isGbpConnected;
  const isFreeBusinessLoading = isFreeBusinessAccount && !connections.isResolved;
  const isFreeBusinessEmpty =
    isFreeBusinessAccount && connections.isResolved && !hasAnyGoogleConnection;
  const isFreeBusinessMissingGa4 =
    isFreeBusinessAccount &&
    connections.isResolved &&
    hasAnyGoogleConnection &&
    !connections.isGa4Connected;
  const showGa4ConnectOnly =
    isFreeBusinessMissingGa4 && selectedTab !== "organic";
  const ga4Unlocks = isAiTab
    ? "visits from AI assistants"
    : "traffic sources, conversions and tracked actions";
  // Business users get the toolbar only once Search Console backs it.
  const showToolbar = !isFreeBusinessAccount || connections.isGscConnected;
  const canOpenBusinessPage = (segment: string) =>
    !isFreeBusinessAccount ||
    (businessId !== null &&
      isFreeBusinessRoute(`/business/${businessId}/${segment}`, businessId));
  const sourceGate = useMemo(
    () =>
      isFreeBusinessAccount && businessId
        ? { businessId, onConnect: () => setConnectionsOpen(true) }
        : null,
    [businessId, isFreeBusinessAccount, setConnectionsOpen],
  );
  const ga4ScopeQuery = useGa4Scope(businessId, {
    enabled: Boolean(
      businessId && !profileDataLoading && isBusinessActive && isGa4Connected
    ),
  });
  const profileForGa4Scope = (profileData || businessProfile) as any;
  const ga4IngestionStatus = ga4ScopeQuery.data?.status ?? profileGa4Status;
  const desiredGa4Scope =
    ga4ScopeQuery.data?.desiredPagePathScope ??
    profileForGa4Scope?.Ga4PagePathScope ??
    null;
  const currentGa4Scope =
    ga4ScopeQuery.data?.currentPagePathScope ??
    profileForGa4Scope?.Ga4IngestedPagePathScope ??
    null;
  const desiredGa4ScopeRevision =
    ga4ScopeQuery.data?.desiredRevision ??
    Number(profileForGa4Scope?.Ga4ScopeRevision || 0);
  const currentGa4ScopeRevision =
    ga4ScopeQuery.data?.currentRevision ??
    Number(profileForGa4Scope?.Ga4IngestedScopeRevision || 0);
  const isGa4ScopeReplacementPending = Boolean(
    desiredGa4ScopeRevision !== currentGa4ScopeRevision ||
      desiredGa4Scope !== currentGa4Scope
  );
  const isGa4DataBlocked =
    isGa4ScopeReplacementPending && ga4IngestionStatus === "failed";
  const isToolbarDataBlocked = isGscIngestionActive || isGa4DataBlocked;
  const areChartControlsDisabled =
    isGa4DataBlocked || showGa4ConnectOnly || (isAiTab && !isGa4Connected);
  const { prefetchPage1 } = usePrefetchAnalyticsPages(businessId);
  const { fetchStrategyTopicKeywords } = useStrategy(businessId || "");
  const urlTopicName = searchParams.get("topicName")?.trim() || "";
  const hasLegacyQueryTerms = searchParams.getAll("query_term").length > 0;
  const shouldResolveTopicKeywords = !isAiTab && urlTopicName.length > 0 && !hasLegacyQueryTerms;

  const {
    data: topicKeywords = [],
    isLoading: topicKeywordsLoading,
    isFetching: topicKeywordsFetching,
    isError: topicKeywordsError,
    error: topicKeywordsErrorData,
    refetch: refetchTopicKeywords,
  } = useQuery({
    queryKey: ["analytics-topic-keywords", businessId, urlTopicName],
    queryFn: () => fetchStrategyTopicKeywords(urlTopicName),
    enabled: !!businessId && shouldResolveTopicKeywords && !isGa4DataBlocked,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 15,
    retry: 2,
  });

  useEffect(() => {
    if (
      businessId &&
      !isAiTab &&
      !isGa4DataBlocked &&
      !profileDataLoading &&
      !ga4ScopeQuery.isLoading
    ) {
      let cleanup: (() => void) | undefined;
      prefetchPage1().then((cleanupFn) => {
        cleanup = cleanupFn;
      });
      return () => {
        if (cleanup) cleanup();
      };
    }
  }, [
    businessId,
    selectedTab,
    ga4ScopeQuery.isLoading,
    isGa4DataBlocked,
    prefetchPage1,
    profileDataLoading,
  ]);

  const isTrialActive =
    ((profileData as any)?.isTrialActive ??
      (businessProfile as any)?.isTrialActive) === true;

  const remainingTrialDays =
    typeof (profileData as any)?.remainingTrialDays === "number"
      ? (profileData as any).remainingTrialDays
      : typeof (businessProfile as any)?.remainingTrialDays === "number"
        ? (businessProfile as any).remainingTrialDays
        : undefined;

  const { getCurrentPlan, computedAlertMessage, handleSubscribe, gateLoading, subscriptionData } =
    useEntitlementGate({
      entitlement: "strategy",
      businessId: businessId || undefined,
      alertMessage:
        "Free trial active. Upgrade anytime to unlock all features.",
    });

  const isWhitelisted =
    (subscriptionData as any)?.whitelisted === true ||
    (subscriptionData as any)?.status === "whitelisted";

  const showTrialBanner = isTrialActive && !isWhitelisted;

  const businessName =
    businessProfile?.Name || businessProfile?.DisplayName || "Business";

  const breadcrumbs = useMemo(
    () => [
      { label: "Home", href: "/" },
      { label: businessName },
      {
        label: "Analytics",
        href: businessId ? `/business/${businessId}/analytics` : undefined,
      },
    ],
    [businessName, businessId]
  );

  // Local search metrics come from GBP, so physical addresses are not selectable.
  const localSearchLocations = useMemo(
    () => campaignLocationOptions((profileData as any)?.Locations ?? businessProfile?.Locations),
    [profileData, businessProfile]
  );
  const brandTerms = useMemo(
    () =>
      normalizeBrandTerms(
        (profileData as any)?.BrandTerms ??
          (profileData as any)?.brand_terms ??
          businessProfile?.BrandTerms
      ),
    [profileData, businessProfile?.BrandTerms]
  );
  const topicQueryFilter = useMemo(
    () =>
      shouldResolveTopicKeywords && topicKeywords.length > 0
        ? { topicName: urlTopicName, keywords: topicKeywords }
        : null,
    [shouldResolveTopicKeywords, topicKeywords, urlTopicName]
  );
  const {
    filters,
    filtersForApi,
    addFilter,
    removeFilter,
    keywordScopeFilter,
  } = useOrganicDeepdiveFilters(brandTerms, topicQueryFilter);
  const keywordScope = (keywordScopeFilter?.expression ??
    "all") as AnalyticsKeywordScope;
  const headerMetricKeys =
    selectedTab === "all" ? ALL_TAB_METRIC_KEYS : CHART_LINE_KEYS;
  const topicKeywordLookupPending =
    shouldResolveTopicKeywords &&
    (!businessId ||
      ((topicKeywordsLoading || topicKeywordsFetching) && topicKeywords.length === 0));
  const topicKeywordLookupEmpty =
    shouldResolveTopicKeywords &&
    !!businessId &&
    !topicKeywordLookupPending &&
    !topicKeywordsError &&
    topicKeywords.length === 0;

  useEffect(() => {
    const parsed = parseAnalyticsUrlTabs(searchParams.get("tab"));
    setSelectedTab(parsed.scope);
    if (parsed.scope === "ai") {
      setAiSubTab(parsed.aiSubTab);
    }
    // Old `?monitoring=1` hand-over links now land on the Monitoring page.
    if (searchParams.get("monitoring") === "1" && businessId) {
      router.replace(`/business/${businessId}/monitoring`);
    }
  }, [searchParams, businessId, router]);

  const handleOverviewFilterSelect = useCallback((filter: DeepdiveFilter) => {
    addFilter(filter);
  }, [addFilter]);

  const handleKeywordScopeChange = useCallback(
    (value: AnalyticsKeywordScope) => {
      if (value === "all") {
        removeFilter("keyword_scope");
        return;
      }

      addFilter({
        dimension: "keyword_scope",
        expression: value as DeepdiveKeywordScope,
        operator: "equals",
      });
    },
    [addFilter, removeFilter]
  );

  const handleTabChange = useCallback(
    (value: string) => {
      if (!["all", "organic", "ai"].includes(value)) return;
      const nextTab = value as AnalyticsScope;

      if (nextTab === selectedTab) return;

      setSelectedTab(nextTab);
      if (nextTab === "ai") {
        setAiSubTab("google-ai");
      }

      const params = new URLSearchParams(searchParams.toString());
      for (const key of ["query", "query_term", "query_label", "topicName", "page", "content_group", "content_group_type", "keyword_scope"]) params.delete(key);
      if (nextTab === "all") params.delete("tab");
      else params.set("tab", nextTab);
      const query = params.toString();
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [selectedTab, searchParams, router, pathname]
  );

  const handleAiSubTabChange = useCallback(
    (value: string) => {
      if (value !== "google-ai" && value !== "ai-traffic") return;
      if (value === aiSubTab) return;
      setAiSubTab(value);

      const params = new URLSearchParams(searchParams.toString());
      for (const key of ["page", "content_group", "content_group_type"]) params.delete(key);
      params.set("tab", value === "ai-traffic" ? "ai-traffic" : "ai");
      const query = params.toString();
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [aiSubTab, searchParams, router, pathname]
  );

  useEffect(() => {
    if (connections.isResolved && !showToolbar && selectedTab !== "all")
      handleTabChange("all");
  }, [connections.isResolved, handleTabChange, selectedTab, showToolbar]);

  useEffect(() => {
    if (availableGroupByOptions.includes(groupBy)) return;
    setGroupBy(getFallbackAnalyticsGrouping(groupBy, availableGroupByOptions));
  }, [availableGroupByOptions, groupBy]);

  useEffect(() => {
    if (selectedTab !== "all" || keywordScope === "all") return;
    removeFilter("keyword_scope");
  }, [keywordScope, removeFilter, selectedTab]);

  const INGESTION_ALLOWED_PERIODS = [
    "7 days",
    "14 days",
    "28 days",
    "last week",
    "this month",
    "last month",
    "3 months",
  ] as const;
  useEffect(() => {
    if (!isGscIngestionActive || isAiTab) return;
    if (!INGESTION_ALLOWED_PERIODS.includes(selectedPeriod as any)) {
      setSelectedPeriod("3 months");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGscIngestionActive, selectedTab]);

  useEffect(() => {
    setShowDeferredSections(false);
    if (isGa4DataBlocked) return;

    let completed = false;
    let timeoutId: number | undefined;
    let idleId: number | undefined;

    const revealDeferredSections = () => {
      if (completed) return;
      completed = true;
      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId);
      }
      if (idleId !== undefined && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
      startTransition(() => {
        setShowDeferredSections(true);
      });
    };

    timeoutId = window.setTimeout(revealDeferredSections, 250);

    if ("requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(revealDeferredSections);
    }

    return () => {
      completed = true;
      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId);
      }
      if (idleId !== undefined && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
    };
  }, [businessId, isGa4DataBlocked]);

  return (
    <div className="flex flex-col min-h-screen scroll-smooth ">
      <PlanModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        currentPlan={isWhitelisted ? "Whitelisted" : showTrialBanner ? "Free Trial" : getCurrentPlan()}
        showFooterButtons={true}
        showAlertBar={true}
        alertSeverity="error"
        alertMessage={computedAlertMessage}
        isDescription={false}
        onSelectPlan={handleSubscribe}
        loading={gateLoading}
      />

      {/* Sticky Header with Breadcrumb and Tabs */}
      <div className="sticky top-0 z-11 bg-foreground-light">
        <PageHeader
          trial={
            showTrialBanner
              ? {
                remainingDays: remainingTrialDays,
              }
              : undefined
          }
          onUpgrade={() => {
            if (!gateLoading) setUpgradeOpen(true);
          }}
          breadcrumbs={breadcrumbs}
        />
        {showToolbar ? (
          <AnalyticsToolbar
            scope={selectedTab}
            onScopeChange={handleTabChange}
            ga4ScopePath={
              ga4IngestionStatus === "completed" && !isGa4ScopeReplacementPending
                ? currentGa4Scope
                : null
            }
            ga4ScopeTitle={analyticsScopeLabel(currentGa4Scope)}
            periodTooltip="Period, grouping, and comparison"
            periodSelector={
              <PeriodSelector
                value={selectedPeriod}
                onValueChange={setSelectedPeriod}
                groupBy={groupBy}
                onGroupByChange={setGroupBy}
                disabledGroupByOptions={ALL_GROUP_BY_OPTIONS.filter(
                  (option) => !availableGroupByOptions.includes(option)
                )}
                comparison={{
                  value: comparisonMode,
                  onValueChange: setComparisonMode,
                  disabled: !isGoogleAiView && (isAiTrafficView ? isGa4DataBlocked : isToolbarDataBlocked),
                }}
                className="w-auto cursor-pointer"
                ingestionActive={!isAiTab && isGscIngestionActive}
                disabled={!isGoogleAiView && areChartControlsDisabled}
              />
            }
            filterChips={
              !isAiTrafficView && filters.length > 0 ? (
                <OrganicDeepdiveHeader
                  filters={filters}
                  onRemoveFilter={removeFilter}
                />
              ) : null
            }
            onPrimaryDrivers={() => {
              if (!businessId) return;
              setPrimaryDriversOpen(true);
            }}
            onMonitoring={
              canOpenBusinessPage("monitoring")
                ? () => {
                    if (!businessId) return;
                    router.push(`/business/${businessId}/monitoring`);
                  }
                : undefined
            }
            onViewReports={
              canOpenBusinessPage("reports")
                ? () => router.push(`/business/${businessId}/reports`)
                : undefined
            }
            onCampaignTracking={
              canOpenBusinessPage("analytics/campaigns")
                ? () => {
                    if (!businessId) return;
                    captureCampaignImpactEvent("campaign_tracking_opened", {
                      business_id: businessId,
                      origin: "analytics_toolbar",
                    });
                    router.push(`/business/${businessId}/analytics/campaigns`);
                  }
                : undefined
            }
            onIndexing={() => {
              if (!businessId) return;
              router.push(`/business/${businessId}/indexing`);
            }}
            onSmartSitemap={() => {
              if (!businessId) return;
              router.push(`/business/${businessId}/analytics/pages`);
            }}
            onContentGroups={() => {
              if (!businessId) return;
              setCustomContentGroupsOpen(true);
            }}
            primaryDriversDisabled={!businessId}
            monitoringDisabled={!businessId}
            reportsDisabled={!businessId}
            indexingDisabled={!businessId}
            smartSitemapDisabled={!businessId}
            contentGroupsDisabled={!businessId || (!isGoogleAiView && isGa4DataBlocked) || isAiTrafficView}
            keywordScope={keywordScope}
            onKeywordScopeChange={handleKeywordScopeChange}
            showKeywordScope={selectedTab === "organic"}
            metricKeys={
              isAiTrafficView
                ? ["clicks", "sessions"]
                : isGoogleAiView
                  ? ["impressions", "clicks"]
                  : headerMetricKeys
            }
            metricLabels={
              isAiTrafficView
                ? { clicks: "AI Assistant sessions", sessions: "Organic Search sessions" }
                : undefined
            }
            visibleLines={
              isAiTrafficView
                ? aiVisibleLines
                : isGoogleAiView
                  ? gscAiVisibleLines
                  : visibleLines
            }
            onLineToggle={
              isAiTrafficView
                ? handleAILineToggle
                : isGoogleAiView
                  ? handleGscAiLineToggle
                  : handleChartLineToggle
            }
            isIngestionActive={isAiTrafficView ? isGa4DataBlocked : isGoogleAiView ? false : isToolbarDataBlocked}
            isDataBlocked={isGoogleAiView ? false : areChartControlsDisabled}
          />
        ) : null}
      </div>

      {/* Tab Content */}
      <GoogleSourceGateProvider value={sourceGate}>
        <div className="w-full max-w-[1224px] flex flex-col">
          {!isAiTab && !isFreeBusinessLoading && !isFreeBusinessEmpty ? (
            <GoogleSourceNotices
              sources={showGa4ConnectOnly
                ? GOOGLE_SOURCE_ORDER.filter((source) => source !== "ga4")
                : GOOGLE_SOURCE_ORDER}
              unlocks={{
                ga4: ga4Unlocks,
                gbp: "how your locations perform in local search",
              }}
            />
          ) : null}
          {isFreeBusinessLoading ? (
            <Loader className="min-h-[420px]" />
          ) : isFreeBusinessEmpty && businessId ? (
            <FreeBusinessConnectionState
              businessId={businessId}
              businessName={businessName}
              onConnect={() => setConnectionsOpen(true)}
            />
          ) : isAiTab ? (
            <>
              <div className="px-7 pt-4 pb-2">
                <Tabs value={aiSubTab} onValueChange={handleAiSubTabChange}>
                  <TabsList className="h-auto rounded-[10px] bg-general-border p-1">
                    <TabsTrigger
                      value="google-ai"
                      className="h-auto min-h-8 rounded-[8px] px-3.5 py-1.5 text-sm font-medium text-general-foreground data-[state=active]:bg-white data-[state=active]:shadow-[0px_1px_2px_-1px_rgba(0,0,0,0.1),0px_1px_3px_0px_rgba(0,0,0,0.1)]"
                    >
                      Google AI Visibility
                    </TabsTrigger>
                    <TabsTrigger
                      value="ai-traffic"
                      className="h-auto min-h-8 rounded-[8px] px-3.5 py-1.5 text-sm font-medium text-general-foreground data-[state=active]:bg-white data-[state=active]:shadow-[0px_1px_2px_-1px_rgba(0,0,0,0.1),0px_1px_3px_0px_rgba(0,0,0,0.1)]"
                    >
                      AI Referral Traffic
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
              {isGoogleAiView ? (
                <GoogleSourceGate source="gsc">
                  <GoogleAiVisibilitySection
                    businessId={businessId}
                    period={selectedPeriod}
                    comparisonMode={comparisonMode}
                    groupBy={groupBy}
                    visibleLines={gscAiVisibleLines}
                    filters={filtersForApi}
                    onSelectFilter={handleOverviewFilterSelect}
                    onOpenCustomContentGroups={() => setCustomContentGroupsOpen(true)}
                    onAvailableGroupingsChange={setAvailableGroupByOptions}
                  />
                </GoogleSourceGate>
              ) : showGa4ConnectOnly ? (
                <div className="p-7">
                  <GoogleSourceEmptyState
                    source="ga4"
                    unlocks={ga4Unlocks}
                    className="min-h-[420px] rounded-lg border border-general-border bg-white"
                  >
                    {null}
                  </GoogleSourceEmptyState>
                </div>
              ) : isGa4DataBlocked ? (
                <Ga4IngestionPanel
                  status={ga4IngestionStatus}
                  stage={
                    ga4ScopeQuery.data?.stage ??
                    profileForGa4Scope?.Ga4IngestionStage ??
                    null
                  }
                  progress={ga4ScopeQuery.data?.progress}
                  error={
                    ga4ScopeQuery.data?.error ??
                    profileForGa4Scope?.Ga4IngestionError ??
                    null
                  }
                  retryError={ga4ScopeQuery.saveError?.message}
                  isRetrying={ga4ScopeQuery.isSaving}
                  canRetry={Boolean(businessId && ga4ScopeQuery.data)}
                  onRetry={() => {
                    if (!businessId || !ga4ScopeQuery.data) return;
                    void ga4ScopeQuery
                      .updateScope({
                        businessUniqueId: businessId,
                        pagePathScope: ga4ScopeQuery.data.desiredPagePathScope,
                      })
                      .catch(() => undefined);
                  }}
                  onEditScope={() => {
                    if (!businessId) return;
                    router.push(
                      isFreeBusinessAccount
                        ? `/business/${businessId}/profile`
                        : `/settings?ga4ScopeBusinessId=${encodeURIComponent(businessId)}`
                    );
                  }}
                />
              ) : (
                <GoogleSourceGate source="ga4">
                  <AITrafficSection
                    businessId={businessId}
                    period={selectedPeriod}
                    comparisonMode={comparisonMode}
                    groupBy={groupBy}
                    scopeRevision={desiredGa4ScopeRevision}
                    visibleLines={aiVisibleLines}
                    onAvailableGroupingsChange={setAvailableGroupByOptions}
                  />
                </GoogleSourceGate>
              )}
            </>
          ) : showGa4ConnectOnly ? (
            <div className="p-7">
              <GoogleSourceEmptyState
                source="ga4"
                unlocks={ga4Unlocks}
                className="min-h-[420px] rounded-lg border border-general-border bg-white"
              >
                {null}
              </GoogleSourceEmptyState>
            </div>
          ) : isGa4DataBlocked ? (
            <Ga4IngestionPanel
              status={ga4IngestionStatus}
              stage={
                ga4ScopeQuery.data?.stage ??
                profileForGa4Scope?.Ga4IngestionStage ??
                null
              }
              progress={ga4ScopeQuery.data?.progress}
              error={
                ga4ScopeQuery.data?.error ??
                profileForGa4Scope?.Ga4IngestionError ??
                null
              }
              retryError={ga4ScopeQuery.saveError?.message}
              isRetrying={ga4ScopeQuery.isSaving}
              canRetry={Boolean(businessId && ga4ScopeQuery.data)}
              onRetry={() => {
                if (!businessId || !ga4ScopeQuery.data) return;
                void ga4ScopeQuery
                  .updateScope({
                    businessUniqueId: businessId,
                    pagePathScope: ga4ScopeQuery.data.desiredPagePathScope,
                  })
                  .catch(() => undefined);
              }}
              onEditScope={() => {
                if (!businessId) return;
                router.push(
                  isFreeBusinessAccount
                    ? `/business/${businessId}/profile`
                    : `/settings?ga4ScopeBusinessId=${encodeURIComponent(businessId)}`
                );
              }}
            />
          ) : topicKeywordLookupPending ? (
            <div className="p-7">
              <div className="flex min-h-[320px] items-center justify-center rounded-lg bg-white p-6 text-center text-muted-foreground">
                Loading topic keywords...
              </div>
            </div>
          ) : shouldResolveTopicKeywords && topicKeywordsError ? (
            <div className="p-7">
              <div className="flex min-h-[320px] flex-col items-center justify-center gap-4 rounded-lg bg-white p-6 text-center">
                <AlertCircle className="h-8 w-8 text-destructive" />
                <p className="font-medium text-destructive">Failed to load topic keywords</p>
                <p className="text-sm text-muted-foreground">
                  {topicKeywordsErrorData instanceof Error
                    ? topicKeywordsErrorData.message
                    : "An error occurred"}
                </p>
                <Button onClick={() => refetchTopicKeywords()}>Try Again</Button>
              </div>
            </div>
          ) : topicKeywordLookupEmpty ? (
            <div className="p-7">
              <div className="flex min-h-[320px] items-center justify-center rounded-lg bg-white p-6 text-center text-muted-foreground">
                No keywords were found for this topic.
              </div>
            </div>
          ) : (
            <>
              <GoogleSourceGate source="gsc">
                <div className="p-7 pb-10">
                  <OrganicPerformanceSection
                    period={selectedPeriod}
                    comparisonMode={comparisonMode}
                    visibleLines={overviewVisibleLines}
                    onLegendToggle={handleChartLineToggle}
                    filters={filtersForApi}
                    funnelVariant={selectedTab === "all" ? "sessions-goals" : "default"}
                    ga4TrafficScope={ga4TrafficScope}
                    groupBy={groupBy}
                    onAvailableGroupingsChange={setAvailableGroupByOptions}
                    isIngestionActive={isGscIngestionActive}
                  />
                </div>
                <DiscoveryPerformanceSection
                  period={selectedPeriod}
                  comparisonMode={comparisonMode}
                  visibleMetrics={overviewVisibleLines}
                  filters={filtersForApi}
                  onSelectFilter={isGscIngestionActive ? undefined : handleOverviewFilterSelect}
                  onOpenCustomContentGroups={() => setCustomContentGroupsOpen(true)}
                  hideTopQueries={selectedTab === "all"}
                  hideHowYouRank={selectedTab === "all"}
                  ga4TrafficScope={ga4TrafficScope}
                  isIngestionActive={isGscIngestionActive}
                />
              </GoogleSourceGate>
              {showDeferredSections ? (
                <>
                  <GoogleSourceGate source="ga4">
                    <SourcesSection
                      period={selectedPeriod}
                      comparisonMode={comparisonMode}
                      hideChannelsChart={selectedTab === "organic"}
                      ga4TrafficScope={ga4TrafficScope}
                    />
                    {selectedTab === "all" ? (
                      <ConversionOverviewSection period={selectedPeriod} />
                    ) : null}
                    <ConversionSection
                      period={selectedPeriod}
                      comparisonMode={comparisonMode}
                      ga4TrafficScope={ga4TrafficScope}
                    />
                  </GoogleSourceGate>
                  <GoogleSourceGate source="gbp">
                    <LocalSearchSection period={selectedPeriod} locations={localSearchLocations} />
                  </GoogleSourceGate>
                </>
              ) : null}
            </>
          )}
        </div>
      </GoogleSourceGateProvider>

      <CustomContentGroupsModal
        open={customContentGroupsOpen}
        onOpenChange={setCustomContentGroupsOpen}
        businessUniqueId={businessId}
        siteUrl={businessProfile?.Website || null}
        period={selectedPeriod}
        trafficScope={ga4TrafficScope}
      />

      <PrimaryDriversSheet
        open={primaryDriversOpen}
        onOpenChange={setPrimaryDriversOpen}
        businessId={businessId}
        businessName={businessName}
      />
      {businessId ? (
        <FreeBusinessConnectionsDialog
          open={connectionsOpen}
          onOpenChange={setConnectionsOpen}
          businessId={businessId}
          website={businessProfile?.Website ?? profileData?.Website ?? ""}
        />
      ) : null}
    </div>
  );
}
