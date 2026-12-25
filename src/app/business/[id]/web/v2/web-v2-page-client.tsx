"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { parseAsStringEnum, useQueryStates } from "nuqs";
import { EntitlementsGuard } from "@/components/molecules/EntitlementsGuard";
import { PageHeader } from "@/components/molecules/PageHeader";
import { WebsiteArchitectureNewPage } from "@/components/organisms/WebsiteArchitectureTable/website-architecture-new-page";
import { WebsiteArchitectureTableClient } from "@/components/organisms/WebsiteArchitectureTable/website-architecture-table-client";
import { WebV2OptimizeTableClient } from "@/components/organisms/WebsiteArchitectureTable/web-v2-optimize-table-client";
import { Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Typography } from "@/components/ui/typography";
import { cn } from "@/lib/utils";
import { useBusinessProfileById } from "@/hooks/use-business-profiles";
import { useJobByBusinessId } from "@/hooks/use-jobs";
import { businessWebHref } from "@/lib/business-navigation";
import { formatVolume } from "@/lib/format";
import { getWorkflowStatus, isOrchestrationActive } from "@/lib/workflow-status";

const WebChannelsTab = dynamic(
  () => import("@/components/organisms/WebChannels/web-channels-tab").then(module => module.WebChannelsTab),
  { loading: () => <p role="status" className="text-sm text-muted-foreground">Loading web channels…</p> },
);

const FormSubmissionsTab = dynamic(
  () => import("@/components/organisms/WebChannels/form-submissions/form-submissions-tab").then(module => module.FormSubmissionsTab),
  { loading: () => <p role="status" className="text-sm text-muted-foreground">Loading submissions…</p> },
);

type WebV2Tab = "new-pages" | "optimize" | "form-submissions" | "settings";

const WEB_V2_TABS: WebV2Tab[] = [
  "new-pages",
  "optimize",
  "form-submissions",
  "settings",
];

export function WebV2PageClient({ businessId }: { businessId: string }) {
  const [totalCount, setTotalCount] = React.useState<number | null>(null);
  const [{ tab }, setQuery] = useQueryStates({
    tab: parseAsStringEnum<WebV2Tab>(WEB_V2_TABS).withDefault("new-pages"),
  });
  const pageScope = tab === "new-pages" || tab === "optimize" ? tab : null;
  const { profileData, profileDataLoading } = useBusinessProfileById(businessId);
  const { data: job } = useJobByBusinessId(tab === "new-pages" ? businessId : null);
  const architectureStatus = getWorkflowStatus(job, "website_architecture");
  const webStrategyStatus = getWorkflowStatus(job, "webpages");
  const waitingForArchitecture = architectureStatus == null && (
    isOrchestrationActive(job) || webStrategyStatus === "pending" || webStrategyStatus === "processing"
  );
  const strategyInProgress = architectureStatus === "pending" || architectureStatus === "processing" ||
    job?.orchestration_status === "build_running" || waitingForArchitecture;
  const businessName = profileData?.Name || profileData?.DisplayName || "Business";
  const breadcrumbs = React.useMemo(
    () => [
      { label: "Home", href: "/" },
      { label: businessName },
      { label: "Web", href: businessWebHref(businessId) },
    ],
    [businessId, businessName],
  );

  if (profileDataLoading) {
    return (
      <div className="flex h-screen flex-col">
        <PageHeader breadcrumbs={breadcrumbs} />
        <div className="flex flex-1 items-center justify-center">
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col">
      <PageHeader breadcrumbs={breadcrumbs} />
      <EntitlementsGuard
        entitlement="web"
        businessId={businessId}
        alertMessage="You're on Starter. Upgrade your plan to unlock Web."
      >
        <div className="flex min-h-0 w-full max-w-[1224px] flex-1 flex-col p-5">
          <Tabs
            value={tab}
            onValueChange={(value) => {
              setTotalCount(null);
              void setQuery({ tab: value as WebV2Tab });
            }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <TabsList className="max-w-full justify-start overflow-x-auto">
                <TabsTrigger value="new-pages">New Pages</TabsTrigger>
                <TabsTrigger value="optimize">Optimize</TabsTrigger>
                <TabsTrigger value="form-submissions">Form submissions</TabsTrigger>
              </TabsList>
              <div className="ml-auto flex items-center gap-3">
                {pageScope && totalCount !== null && (!strategyInProgress || totalCount > 0) && (
                  <Typography
                    variant="p"
                    className="text-right text-sm tabular-nums text-general-muted-foreground"
                  >
                    {formatVolume(totalCount)} Pages
                  </Typography>
                )}
                {pageScope && (
                  <WebsiteArchitectureNewPage key={businessId} businessId={businessId} scope={pageScope} />
                )}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className={cn(
                        "size-9 shrink-0 text-general-muted-foreground hover:text-general-foreground",
                        tab === "settings" && "bg-general-border text-general-foreground",
                      )}
                      onClick={() => {
                        setTotalCount(null);
                        void setQuery({ tab: "settings" });
                      }}
                      aria-label="Web settings"
                      aria-pressed={tab === "settings"}
                    >
                      <Settings className="size-5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Web settings</TooltipContent>
                </Tooltip>
              </div>
            </div>
            <div className="mt-4 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
              {tab === "settings" ? (
                <TabsContent value="settings" className="min-h-0 flex-1 overflow-hidden">
                  <WebChannelsTab businessId={businessId} defaultSiteUrl={profileData?.Website} variant="webV2" />
                </TabsContent>
              ) : tab === "form-submissions" ? (
                <TabsContent value="form-submissions" className="flex min-h-0 flex-1 flex-col overflow-hidden">
                  <FormSubmissionsTab key={businessId} businessId={businessId} onOpenSettings={() => void setQuery({ tab: "settings" })} />
                </TabsContent>
              ) : tab === "optimize" ? (
                <WebV2OptimizeTableClient
                  businessId={businessId}
                  website={profileData?.Website}
                  onTotalCountChange={setTotalCount}
                />
              ) : (
                <WebsiteArchitectureTableClient
                  key={strategyInProgress ? "strategy-in-progress" : "architecture"}
                  businessId={businessId}
                  scope="new-pages"
                  strategyInProgress={strategyInProgress}
                  showQuickTypeFilter={false}
                  showDownload={false}
                  showCount={false}
                  onTotalCountChange={setTotalCount}
                  returnToV2
                />
              )}
            </div>
          </Tabs>
        </div>
      </EntitlementsGuard>
    </div>
  );
}
