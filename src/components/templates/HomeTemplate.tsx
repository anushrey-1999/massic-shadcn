"use client";

import { useMemo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthStore } from "@/store/auth-store";
import { useBusinessProfiles } from "@/hooks/use-business-profiles";
import {
  useBusinessPreviews,
  type BusinessPreviewItem,
} from "@/hooks/use-business-previews";
import { useGoogleAccounts } from "@/hooks/use-google-accounts";
import { useDashboardTags } from "@/hooks/use-dashboard-tags";
import { useDashboardTagVisibility } from "@/hooks/use-dashboard-tag-visibility";
import {
  useHealthStatusBatch,
  type HealthStatusRow,
} from "@/hooks/use-health-status";
import { api } from "@/hooks/use-api";
import type { JobDetails } from "@/hooks/use-jobs";
import { cn } from "@/lib/utils";
import { BusinessPreviewCard } from "@/components/molecules/home/BusinessPreviewCard";
import type { PreviewGraph } from "@/components/molecules/home/MiniAreaChart";
import { OnboardingCard } from "@/components/molecules/home/OnboardingCard";
import { EmptyState } from "@/components/molecules/EmptyState";
import {
  HOME_PERIODS,
  HOME_SIGNAL_FILTERS,
  HomeFilterBar,
  type HomePeriodValue,
  type HomeSignalCounts,
  type HomeSignalFilterValue,
} from "@/components/molecules/home/HomeFilterBar";

type PreviewStats = {
  Total?: string | number;
  Trend?: "up" | "down" | string;
  Diff?: string | number;
};

type PreviewMainStats = {
  Clicks?: PreviewStats;
  Impressions?: PreviewStats;
  goals?: PreviewStats;
};

function safeJsonParse<T>(value: string | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function normalizeUrlDomain(input: string) {
  const raw = (input || "").trim().toLowerCase();
  if (!raw) return "";
  const cleaned = raw.replace(/^sc-domain:/, "");
  try {
    const withProto = cleaned.startsWith("http")
      ? cleaned
      : `https://${cleaned}`;
    const url = new URL(withProto);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return (
      cleaned
        .replace(/^https?:\/\//, "")
        .replace(/^www\./, "")
        .split("/")[0] || raw
    );
  }
}

function compareStrings(a: string, b: string) {
  return a.localeCompare(b, undefined, { sensitivity: "base" });
}

// PRD §2.1 — sort order: Red+Down first … Green+Up … Gray … no-data last
const HEALTH_URGENCY: Partial<Record<string, number>> = {
  "red-down": 0,   "red-flat": 1,   "red-up": 2,
  "amber-down": 3, "amber-flat": 4, "amber-up": 5,
  "green-down": 6, "green-flat": 7, "green-up": 8,
  "gray-none": 9,
};

function getUrgencyScore(status: HealthStatusRow | undefined): number {
  if (!status?.health_color) return 10; // not yet computed → bottom
  if (status.health_color === "gray") return 9;
  const key = `${status.health_color}-${status.trend_arrow ?? "flat"}`;
  return HEALTH_URGENCY[key] ?? 10;
}
const HOME_SECTIONS_STORAGE_KEY = "home:sections";
const businessScrollClass = "relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain px-4 pt-1 pb-4 massic-focus [scrollbar-gutter:stable]";

function parseStoredHomeSections(value: string | null) {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as any;
    if (!parsed || typeof parsed !== "object") return null;
    const { showActive, showOnboarding } = parsed;
    if (typeof showActive !== "boolean" || typeof showOnboarding !== "boolean")
      return null;
    return { showActive, showOnboarding };
  } catch {
    return null;
  }
}

export function HomeTemplate() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const greetingName = user?.firstName || user?.FirstName || user?.name || user?.Name || user?.username || "there";

  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState<HomePeriodValue>("3 months");
  const [selectedSignals, setSelectedSignals] = useState<
    HomeSignalFilterValue[]
  >([]);
  // Default to nothing selected on first render to avoid briefly showing the wrong
  // selection before localStorage is read.
  const [showActive, setShowActive] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [sectionsReady, setSectionsReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = parseStoredHomeSections(
      window.localStorage.getItem(HOME_SECTIONS_STORAGE_KEY)
    );
    if (stored) {
      setShowActive(stored.showActive);
      setShowOnboarding(stored.showOnboarding);
    } else {
      // Only default Active when nothing is stored.
      setShowActive(true);
      setShowOnboarding(false);
    }
    setSectionsReady(true);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!sectionsReady) return;
    window.localStorage.setItem(
      HOME_SECTIONS_STORAGE_KEY,
      JSON.stringify({ showActive, showOnboarding })
    );
  }, [sectionsReady, showActive, showOnboarding]);

  const { profiles, sidebarDataLoading: profilesLoading } = useBusinessProfiles();
  const {
    previews,
    isLoading: previewsLoading,
    isFetching: previewsFetching,
    error: previewsError,
    refetchBusinessPreviews,
  } = useBusinessPreviews(period);
  const { connectGoogleAccount } = useGoogleAccounts();
  const dashboardTags = useDashboardTags();
  const tagVisibility = useDashboardTagVisibility(dashboardTags, profiles, profilesLoading);
  const {
    matchesTagVisibility,
    hasTagVisibilityFilter,
    isTagVisibilityLoading,
  } = tagVisibility;

  const joined = useMemo(() => {
    const profileByUniqueId = new Map<
      string,
      { name: string; domain: string }
    >();
    for (const profile of profiles) {
      const uniqueId = profile.UniqueId;
      if (!uniqueId) continue;
      const domain = normalizeUrlDomain(profile.Website || "");
      profileByUniqueId.set(String(uniqueId), {
        name: profile.Name || profile.DisplayName || domain || String(uniqueId),
        domain,
      });
    }

    return previews.map((preview) => {
      const domain = normalizeUrlDomain(preview.url);
      const uniqueId = preview.businessUniqueId
        ? String(preview.businessUniqueId)
        : null;
      const match = uniqueId ? profileByUniqueId.get(uniqueId) : undefined;
      return {
        preview,
        domain: match?.domain || domain,
        name: match?.name || domain,
        uniqueId,
      };
    });
  }, [previews, profiles]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return joined.filter(item => {
      if (!matchesTagVisibility(item.uniqueId)) return false;

      if (!query) return true;
      return (
        item.name.toLowerCase().includes(query) || item.domain.includes(query)
      );
    });
  }, [
    joined,
    matchesTagVisibility,
    search,
  ]);

  const onboardingCandidates = useMemo(() => {
    return filtered.filter((item) => Boolean(item.uniqueId));
  }, [filtered]);

  const onboardingCandidateIds = useMemo(() => {
    const ids = onboardingCandidates
      .map((item) => item.uniqueId)
      .filter((x): x is string => Boolean(x));
    ids.sort();
    return ids;
  }, [onboardingCandidates]);

  const {
    data: onboardingJobsByBusinessId = {},
    isLoading: onboardingJobsLoading,
  } = useQuery<Record<string, JobDetails | null>>({
    queryKey: ["homeOnboardingJobs", onboardingCandidateIds],
    queryFn: async () => {
      if (onboardingCandidateIds.length === 0) return {};

      const results = await Promise.all(
        onboardingCandidateIds.map(async (businessId) => {
          try {
            const job = await api.get<JobDetails>(
              `/jobs/${businessId}`,
              "python"
            );
            return [businessId, job || null] as const;
          } catch (error: any) {
            if (error?.response?.status === 404) {
              return [businessId, null] as const;
            }
            return [businessId, null] as const;
          }
        })
      );

      return Object.fromEntries(results);
    },
    enabled: onboardingCandidateIds.length > 0,
    staleTime: 30 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const onboardingCards = useMemo(() => {
    return onboardingCandidates
      .filter((item) => {
        const preview = item.preview as BusinessPreviewItem;
        const businessId = item.uniqueId;
        if (!businessId) return false;

        const job = onboardingJobsByBusinessId[businessId] || null;
        const jobExists = Boolean(job?.job_id);
        const isGscConnected = preview?.isGscConnected === true;
        const isGa4Connected = preview?.isGa4Connected === true;
        const isGbpConnected = preview?.isGbpConnected === true;

        return (
          !isGscConnected || !isGa4Connected || !isGbpConnected || !jobExists
        );
      })
      .map((item) => {
        const preview = item.preview as BusinessPreviewItem;
        const businessId = item.uniqueId as string;

        const job = onboardingJobsByBusinessId[businessId] || null;
        const jobExists = Boolean(job?.job_id);

        const tasks = [
          {
            id: `${businessId}-gsc`,
            title: "Connect Google Search Console",
            description: "See how your site performs in search",
            completed: preview?.isGscConnected === true,
            action: "settings" as const,
          },
          {
            id: `${businessId}-ga4`,
            title: "Connect Google Analytics",
            description: "Tie search traffic to real business outcomes",
            completed: preview?.isGa4Connected === true,
            action: "settings" as const,
          },
          {
            id: `${businessId}-gbp`,
            title: "Connect Google Business Profile",
            description: "Improve local and map visibility",
            completed: preview?.isGbpConnected === true,
            action: "settings" as const,
          },
          {
            id: `${businessId}-job`,
            title: "Complete profile",
            description: "Tailor strategy to your unique business",
            completed: jobExists,
            action: "profile" as const,
          },
        ];

        return {
          id: businessId,
          businessName: item.name,
          tasks,
        };
      })
      .sort((a, b) => compareStrings(a.businessName, b.businessName));
  }, [onboardingCandidates, onboardingJobsByBusinessId]);

  const activeBusinesses = useMemo(() => {
    const active: typeof filtered = [];

    for (const item of filtered) {
      const mainStats = safeJsonParse<PreviewMainStats>(
        item.preview.mainstats,
        {}
      );
      const clicks = mainStats?.Clicks || {};
      const impressions = mainStats?.Impressions || {};

      const showConnectGoogle =
        Object.keys(clicks || {}).length === 0 ||
        Object.keys(impressions || {}).length === 0;

      if (!showConnectGoogle) {
        active.push(item);
      }
    }

    // A-Z as base order; urgency sort is applied in sortedActiveBusinesses below
    active.sort((a, b) => compareStrings(a.name, b.name));
    return active;
  }, [filtered]);

  // Collect business IDs to fetch health status in one batch call
  const activeBusinessIds = useMemo(
    () => activeBusinesses.map((b) => b.uniqueId).filter((id): id is string => !!id),
    [activeBusinesses]
  );

  const { statusMap, isLoading: healthLoading } =
    useHealthStatusBatch(activeBusinessIds);

  const filteredActiveBusinesses = useMemo(() => {
    if (selectedSignals.length === 0) return activeBusinesses;
    const wanted = new Set<HomeSignalFilterValue>(selectedSignals);
    return activeBusinesses.filter(({ uniqueId }) => {
      const status = uniqueId ? statusMap[uniqueId] : undefined;
      // A missing or gray row both read as "No Signal" to the user.
      const color = status?.health_color ?? "gray";
      return wanted.has(color as HomeSignalFilterValue);
    });
  }, [activeBusinesses, selectedSignals, statusMap]);

  const healthFilterCounts = useMemo<HomeSignalCounts>(() => {
    const counts: HomeSignalCounts = {
      red: 0,
      amber: 0,
      gray: 0,
      green: 0,
    };

    for (const business of activeBusinesses) {
      const status = business.uniqueId ? statusMap[business.uniqueId] : undefined;
      const color = status?.health_color;

      if (!color || color === "gray") {
        counts.gray += 1;
        continue;
      }

      counts[color] += 1;
    }

    return counts;
  }, [activeBusinesses, statusMap]);

  // Re-sort by PRD urgency order (Red+Down → … → Gray → no-data)
  // Ties in urgency keep the underlying A-Z order (stable sort)
  const sortedActiveBusinesses = useMemo(() => {
    return [...filteredActiveBusinesses].sort((a, b) => {
      const scoreA = getUrgencyScore(a.uniqueId ? statusMap[a.uniqueId] : undefined);
      const scoreB = getUrgencyScore(b.uniqueId ? statusMap[b.uniqueId] : undefined);
      return scoreA - scoreB;
    });
  }, [filteredActiveBusinesses, statusMap]);

  const selectedHealthFilterOption = HOME_SIGNAL_FILTERS.find((option) =>
    selectedSignals.includes(option.value)
  );
  const signalFilterEmptyDescription = selectedHealthFilterOption
    ? `No active businesses match the ${selectedHealthFilterOption.label.toLowerCase()} filter`
    : "No active businesses match the current filters";
  // Health rows back both the signal filter and the card badges, so the board is
  // only ready once they land. Without this the first batch reads as "everything
  // filtered out" and the empty state flashes in place of the skeletons.
  const activeSectionLoading = previewsLoading || healthLoading || isTagVisibilityLoading;
  const isStatusFilterEmpty =
    !activeSectionLoading &&
    activeBusinesses.length > 0 &&
    sortedActiveBusinesses.length === 0;
  const activeEmptyDescription = search.trim()
    ? "No active businesses match your search."
    : hasTagVisibilityFilter
      ? "No active businesses match the visible tags."
      : "Connect your business from Settings or create one manually.";
  const onboardingEmptyDescription = search.trim()
    ? "No onboarding businesses match your search."
    : hasTagVisibilityFilter
      ? "No onboarding businesses match the visible tags."
      : "No onboarding businesses found.";

  const showBothSections = showActive && showOnboarding;
  const onboardingSectionLoading = previewsLoading || onboardingJobsLoading || isTagVisibilityLoading;
  const businessGridClass = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] items-stretch gap-3";
  const activeGridClass = cn(businessGridClass, showBothSections && "@min-[58rem]:grid-cols-2");
  const onboardingGridClass = cn(businessGridClass, showBothSections && "@min-[58rem]:grid-cols-1");

  const handleOpen = (uniqueId: string | null, url: string) => {
    if (uniqueId) {
      router.push(`/business/${uniqueId}/analytics`);
      return;
    }

    if (url) {
      window.open(url.startsWith("http") ? url : `https://${url}`, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-general-primary-foreground">
      <div className="flex min-h-0 w-full max-w-[1224px] flex-1 flex-col gap-5 px-5 py-6">
        <div className="flex shrink-0 flex-col gap-5">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">
              Hi, {greetingName}
            </h1>
            <Button type="button" size="lg" onClick={() => router.push("/create-business")}>
              <Plus aria-hidden />
              Add business
            </Button>
          </header>

          <HomeFilterBar
            search={search}
            onSearchChange={setSearch}
            period={period}
            onPeriodChange={setPeriod}
            signalsLoading={activeSectionLoading}
            selectedSignals={selectedSignals}
            onSelectedSignalsChange={setSelectedSignals}
            signalCounts={healthFilterCounts}
            showActive={showActive}
            onShowActiveChange={setShowActive}
            showOnboarding={showOnboarding}
            onShowOnboardingChange={setShowOnboarding}
            tagVisibility={tagVisibility}
            profiles={profiles}
            dashboardTags={dashboardTags}
          />
        </div>

        <div className="@container min-h-0 flex-1 overflow-hidden rounded-(--massic-radius-surface) bg-card">
          {sectionsReady && (!showActive && !showOnboarding ? (
            <EmptyState
              title="No sections selected"
              description="Use View to show Active or Onboarding businesses."
              icon={null}
              showCard={false}
              className="min-h-48 px-4 py-8"
            />
          ) : previewsError && previews.length === 0 ? (
            <Card variant="dashboard" role="alert" className="m-4">
              <CardContent className="flex flex-col items-center justify-center gap-3 text-center">
                <div>
                  <h2 className="text-sm font-medium">Couldn’t load businesses</h2>
                  <p className="mt-1 text-sm text-general-muted-foreground">Try loading the selected time period again.</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={previewsFetching}
                  onClick={() => void refetchBusinessPreviews()}
                >
                  {previewsFetching ? "Retrying…" : "Retry"}
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className={cn("grid h-full grid-rows-1", showBothSections && "grid-rows-2 @min-[58rem]:grid-cols-3 @min-[58rem]:grid-rows-1")}>
              {showActive && (
                <section
                  aria-labelledby="home-active-businesses"
                  aria-busy={activeSectionLoading}
                  className={cn("flex min-h-0 min-w-0 flex-col", showBothSections && "@min-[58rem]:col-span-2")}
                >
                  <div className="flex shrink-0 items-baseline justify-between gap-3 px-4 pt-4 pb-2">
                    <h2 id="home-active-businesses" className="text-lg font-medium">Active businesses</h2>
                    {!activeSectionLoading && (
                      <span className="text-xs tabular-nums text-general-muted-foreground">
                        {sortedActiveBusinesses.length} {sortedActiveBusinesses.length === 1 ? "business" : "businesses"}
                      </span>
                    )}
                  </div>
                  <div role="group" aria-label="Active business cards" tabIndex={0} className={businessScrollClass}>
                    {activeSectionLoading ? (
                      <div className={activeGridClass} aria-hidden>
                        {Array.from({ length: showBothSections ? 4 : 6 }, (_, index) => (
                          <Card key={index} variant="dashboard" className="gap-5">
                            <CardHeader>
                              <div className="grid h-7 w-32"><Skeleton /></div>
                            </CardHeader>
                            <CardContent className="grid gap-4">
                              <div className="grid auto-rows-[2.5rem] grid-cols-3 gap-3">
                                <Skeleton />
                                <Skeleton />
                                <Skeleton />
                              </div>
                              <div className="grid h-16"><Skeleton /></div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    ) : activeBusinesses.length === 0 ? (
                      <EmptyState
                        title="No active businesses"
                        description={activeEmptyDescription}
                        icon={null}
                        showCard={false}
                        className="min-h-48 px-4 py-8"
                        buttons={hasTagVisibilityFilter || search.trim() ? undefined : [
                          { label: "Go to Settings", href: "/settings" },
                          { label: "Add business", href: "/create-business" },
                        ]}
                      />
                    ) : isStatusFilterEmpty ? (
                      <EmptyState
                        title="No matching businesses"
                        description={signalFilterEmptyDescription}
                        icon={null}
                        showCard={false}
                        className="min-h-48 px-4 py-8"
                      />
                    ) : (
                      <div className={activeGridClass}>
                        {sortedActiveBusinesses.map(({ preview, name, domain, uniqueId }) => {
                          const mainStats = safeJsonParse<PreviewMainStats>(preview.mainstats, {});
                          return (
                            <BusinessPreviewCard
                              key={uniqueId ?? domain}
                              businessId={uniqueId ?? undefined}
                              name={name}
                              url={preview.url}
                              graph={safeJsonParse<PreviewGraph>(preview.graph, {})}
                              impressions={mainStats?.Impressions}
                              clicks={mainStats?.Clicks}
                              goals={mainStats?.goals}
                              isGa4Connected={preview.isGa4Connected}
                              period={period}
                              healthStatus={uniqueId ? statusMap[uniqueId] : undefined}
                              onConnectGoogle={connectGoogleAccount}
                              onClick={() => handleOpen(uniqueId, preview.url)}
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
              )}

              {showOnboarding && (
                <section
                  aria-labelledby="home-onboarding"
                  aria-busy={onboardingSectionLoading}
                  className={cn(
                    "flex min-h-0 min-w-0 flex-col",
                    showBothSections && "border-t border-border/60 @min-[58rem]:border-t-0 @min-[58rem]:border-l"
                  )}
                >
                  <div className="flex shrink-0 items-baseline justify-between gap-3 px-4 pt-4 pb-2">
                    <h2 id="home-onboarding" className="text-lg font-medium">Onboarding</h2>
                    {!onboardingSectionLoading && (
                      <span className="text-xs tabular-nums text-general-muted-foreground">
                        {onboardingCards.length} {onboardingCards.length === 1 ? "business" : "businesses"}
                      </span>
                    )}
                  </div>
                  <div role="group" aria-label="Onboarding cards" tabIndex={0} className={businessScrollClass}>
                    {onboardingSectionLoading ? (
                      <div className={onboardingGridClass} aria-hidden>
                        {[1, 2, 3].map((index) => (
                          <Card key={index} variant="dashboard">
                            <CardHeader className="flex items-center justify-between gap-2">
                              <div className="grid h-5 w-32"><Skeleton /></div>
                              <div className="grid h-4 w-20"><Skeleton /></div>
                            </CardHeader>
                            <CardContent>
                              <div className="grid auto-rows-[2.5rem] gap-2">
                                <Skeleton />
                                <Skeleton />
                                <Skeleton />
                                <Skeleton />
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    ) : onboardingCards.length === 0 ? (
                      <EmptyState
                        title="No onboarding businesses"
                        description={onboardingEmptyDescription}
                        icon={null}
                        showCard={false}
                        className="min-h-48 px-4 py-8"
                      />
                    ) : (
                      <div className={onboardingGridClass}>
                        {onboardingCards.map((card) => (
                          <OnboardingCard
                            key={card.id}
                            businessId={card.id}
                            businessName={card.businessName}
                            tasks={card.tasks}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
