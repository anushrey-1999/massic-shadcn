"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CircleAlert, MoreHorizontal, RotateCcw } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { PageHeader } from "@/components/molecules/PageHeader";
import { EntitlementsGuard } from "@/components/molecules/EntitlementsGuard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MassicAmoebaLoader } from "@/components/ui/massic-amoeba-loader";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Typography } from "@/components/ui/typography";
import { useBusinessProfileById } from "@/hooks/use-business-profiles";
import { useFeatureActionGuard } from "@/hooks/use-permissions";
import {
  architectureContentKey,
  architectureRequestError,
  isArchitectureContentRunning,
  isArchitecturePageId,
  useWebsiteArchitectureContent,
} from "@/hooks/use-website-architecture-content";
import { cn } from "@/lib/utils";
import {
  architectureListHref,
  architectureRequestHref,
  formatArchitectureSlug,
  resolveArchitectureLiveUrl,
} from "@/lib/website-architecture-navigation";
import type {
  ArchitectureContentArtifact,
  ArchitectureContentMode,
  ArchitectureContentStage,
} from "@/types/website-architecture-content-types";
import { ArchitectureInstructionsDialog } from "../WebsiteArchitectureTable/architecture-instructions-dialog";
import { ArchitectureInsightsPanel, getPageInsights, insightTabs, type ArchitectureInsightsTab } from "./architecture-insights-panel";
import { ArchitectureMetaStrip } from "./architecture-meta-strip";
import { ArchitectureQuestions, ArchitectureQuestionHistory } from "./website-architecture-questions";
import { WebsiteArchitectureRenderer } from "./website-architecture-renderer";
import { SanityWebV2Publish, useSanityWebV2Publication } from "./sanity-web-v2-publish";
import { ChangesBar } from "./copydesk/changes-bar";
import { CopydeskProvider, useCopydesk } from "./copydesk/copydesk-context";
import { CopydeskWorkspace, type WorkspaceSidePanel } from "./copydesk/copydesk-workspace";
import { HelpMeWriteButton } from "./copydesk/help-me-write-button";
import { ArchitectureImagesProvider } from "./images/architecture-images-context";
import { PageMapSettings, PageWidgetsProvider } from "./page-widgets";

const STAGE_MESSAGES: Record<ArchitectureContentStage, string> = {
  adhoc: "Finding where this page fits…",
  brief: "Planning the page…",
  writing: "Writing the page…",
  composition: "Assembling the preview…",
  review: "Reviewing the page…",
};

// The server's wording for the same conflicts (HTTP 409), shown before a send would hit them.
const COPYDESK_RUNNING = "A request is running for this page. It can be edited when the request ends.";
const COPYDESK_NO_VERSION = "This page has no saved version to edit.";
const IMAGES_NEED_RELOAD = "Reload the page to edit its images.";

const FAILURE_MESSAGES = new Map([
  ["page_busy", "The matching page already has a request in progress. Check its status in Web."],
  ["body_unavailable", "Massic couldn’t read the live page. Check that the URL is reachable before trying again."],
  ["turn", "Massic couldn’t save a page for this request. Return to Web to try again."],
]);

export function WebsiteArchitecturePreview({ businessId, pageId }: { businessId: string; pageId: string }) {
  const { profileData } = useBusinessProfileById(businessId);
  const scrollRegion = useRef<HTMLDivElement>(null);
  const search = useSearchParams();
  const backHref = architectureListHref(businessId, search);
  const backLabel = search.get("architectureOrigin") === "v2" ? "Web" : "Web Architecture";
  const title = search.get("title")?.trim().slice(0, 200);
  const slug = formatArchitectureSlug(search.get("slug"));
  const runParam = search.get("run");
  const run = runParam === "generate" || runParam === "optimize" ? runParam : undefined;
  const site = profileData?.Website?.trim().replace(/^sc-domain:/i, "");
  const siteUrl = site && (/^https?:\/\//i.test(site) ? site : `https://${site}`);

  const pageKey = JSON.stringify([businessId, pageId]);

  return (
    <CopydeskProvider key={pageKey} businessId={businessId} pageId={pageId}>
      <PreviewWorkspace
        pageKey={pageKey}
        businessId={businessId}
        pageId={pageId}
        profileName={profileData?.Name || profileData?.DisplayName || "Business"}
        site={siteUrl}
        title={title}
        slug={slug}
        run={run}
        scrollRegion={scrollRegion}
        backHref={backHref}
        backLabel={backLabel}
      />
    </CopydeskProvider>
  );
}

function PreviewWorkspace({
  pageKey, businessId, pageId, profileName, site, title, slug, run, scrollRegion, backHref, backLabel,
}: {
  pageKey: string;
  businessId: string;
  pageId: string;
  profileName: string;
  site?: string;
  title?: string;
  slug?: string;
  run?: "generate" | "optimize";
  scrollRegion: RefObject<HTMLDivElement | null>;
  backHref: string;
  backLabel: string;
}) {
  const { open: copydeskOpen, closePanel: closeCopydesk, previewRef } = useCopydesk();
  const [insightsTab, setInsightsTab] = useState<ArchitectureInsightsTab | null>(null);
  const [insightsArtifact, setInsightsArtifact] = useState<ArchitectureContentArtifact | null>(null);

  useEffect(() => {
    if (copydeskOpen) setInsightsTab(null);
  }, [copydeskOpen]);

  const openInsights = useCallback((tab: ArchitectureInsightsTab) => {
    closeCopydesk();
    setInsightsTab(tab);
  }, [closeCopydesk]);

  const sidePanel: WorkspaceSidePanel | null = insightsTab && !copydeskOpen && insightsArtifact
    ? {
        id: "architecture-insights",
        title: "Page insights",
        description: "Inspect findings, changes, gaps and issues for this page.",
        resizeLabel: "Resize page insights panel",
        onClose: () => setInsightsTab(null),
        content: (
          <ArchitectureInsightsPanel
            tab={insightsTab}
            onTabChange={setInsightsTab}
            onClose={() => setInsightsTab(null)}
            insights={getPageInsights(insightsArtifact)}
            sections={insightsArtifact.assembly?.sections ?? []}
            previewRef={previewRef}
            className="animate-in fade-in-0 slide-in-from-right-2 duration-200 motion-reduce:animate-none"
          />
        ),
      }
    : null;

  return (
    <div className="flex h-dvh min-w-0 flex-col overflow-hidden">
      <div className="[&_nav]:min-w-0 [&_nav]:flex-wrap [&_nav>span]:min-w-0 [&_nav>span]:[overflow-wrap:anywhere]">
        <PageHeader showAskMassic={false} breadcrumbs={[
          { label: "Home", href: "/" },
          { label: profileName },
          { label: backLabel, href: backHref },
          { label: "Preview" },
        ]} />
      </div>
      <CopydeskWorkspace sidePanel={sidePanel}>
        <div ref={scrollRegion} className="flex h-full min-h-0 flex-col overflow-y-auto px-4 pt-4 pb-5 [overflow-anchor:none] sm:px-6">
          <div className="flex min-h-0 w-full max-w-4xl flex-1 flex-col gap-3">
            <EntitlementsGuard
              entitlement="web"
              businessId={businessId}
              loadingFallback={<><PreviewBack href={backHref} /><PreviewLoading title={title || slug} message={run === "optimize" ? "Optimizing page…" : run === "generate" ? "Generating page…" : "Loading preview…"} /></>}
            >
              <PreviewContent
                key={pageKey}
                businessId={businessId}
                pageId={pageId}
                site={site}
                title={title}
                slug={slug}
                run={run}
                scrollRegion={scrollRegion}
                backHref={backHref}
                activeInsightsTab={insightsTab}
                onOpenInsights={openInsights}
                onArtifact={setInsightsArtifact}
              />
            </EntitlementsGuard>
          </div>
        </div>
      </CopydeskWorkspace>
    </div>
  );
}

function PreviewContent({
  businessId, pageId, site, title, slug, run, scrollRegion, backHref, activeInsightsTab, onOpenInsights, onArtifact,
}: {
  businessId: string;
  pageId: string;
  site?: string;
  title?: string;
  slug?: string;
  run?: "generate" | "optimize";
  scrollRegion: RefObject<HTMLDivElement | null>;
  backHref: string;
  activeInsightsTab: ArchitectureInsightsTab | null;
  onOpenInsights: (tab: ArchitectureInsightsTab) => void;
  onArtifact: (artifact: ArchitectureContentArtifact | null) => void;
}) {
  const router = useRouter();
  const search = useSearchParams();
  const client = useQueryClient();
  const followed = useRef<string | null>(null);
  const { artifactOptions, start, startByUrl, submitAnswers } = useWebsiteArchitectureContent(businessId);
  const guardGenerate = useFeatureActionGuard("web.generatePage");
  const [regenerateOpen, setRegenerateOpen] = useState(false);
  const regenerateLock = useRef(false);
  const query = useQuery(artifactOptions(pageId, Boolean(run)));
  const artifact = query.data;
  const status = artifact?.request_status;
  const v2 = artifact?.schema_version === 2;
  const canPublish = v2 && artifact.current?.status === "success" && Boolean(artifact.assembly?.sections?.length) &&
    (artifact.action === "CREATE" || artifact.action === "OPTIMIZE");
  const publication = useSanityWebV2Publication(businessId, artifact?.page_id ?? pageId,
    canPublish && status === "success" && artifact.resolved_page_id == null && !query.isError);
  const sourceId = artifact?.request?.from_page_id;
  const hasSource = v2 && isArchitecturePageId(sourceId) && sourceId !== pageId;
  const source = useQuery({
    ...artifactOptions(hasSource ? sourceId : "", true),
    enabled: hasSource,
    refetchInterval: false,
  });
  const rounds = [...(source.data?.answered ?? []), ...(artifact?.answered ?? [])];
  const optimize = artifact?.action ? artifact.action === "OPTIMIZE" : run === "optimize";
  const pageTitle = title ||
    artifact?.assembly?.page?.h1?.trim() ||
    artifact?.assembly?.meta?.title_tag?.trim() ||
    (!v2 ? artifact?.package?.page?.h1?.trim() || artifact?.package?.page?.title_tag?.trim() : undefined) ||
    (artifact?.origin === "ad_hoc" ? "New page" : undefined);
  const currentUrl = artifact?.inputs?.page?.current_url?.trim();
  const finalUrl = artifact?.inputs?.page?.final_url?.trim();
  const fromOptimizeTab = search.get("architectureOrigin") === "v2" && search.get("architectureTab") === "optimize";
  const requestedSlug = fromOptimizeTab ? search.get("slug") : null;
  const optimizePath = requestedSlug?.startsWith("/") ? requestedSlug : undefined;
  const isLivePage = optimize || artifact?.origin === "published_page";
  const liveSite = site || artifact?.inputs?.business?.site_url?.trim();
  const publishedUrl = artifact?.action === "CREATE" ? resolveArchitectureLiveUrl(publication.liveUrl) : undefined;
  const liveUrl = publishedUrl || (isLivePage || fromOptimizeTab
    ? resolveArchitectureLiveUrl(currentUrl, liveSite) || resolveArchitectureLiveUrl(optimizePath, liveSite)
    : undefined);
  const showLiveUrl = isLivePage || Boolean(liveUrl);
  const displayUrl = showLiveUrl ? liveUrl || currentUrl || optimizePath || finalUrl : finalUrl || currentUrl;
  const pageSlug = formatArchitectureSlug(displayUrl) || slug;
  const regenerateUrl = optimize || artifact?.origin === "published_page" ? currentUrl : undefined;
  const regenerate = useMutation({
    retry: false,
    mutationFn: async ({ instructions, mode }: { instructions: string; mode: ArchitectureContentMode }) => {
      if (regenerateUrl) return startByUrl({ url: regenerateUrl, instructions, mode });
      const queryKey = architectureContentKey(businessId, pageId);
      await client.cancelQueries({ queryKey, exact: true });
      const result = await start({ pageId, instructions, mode });
      client.setQueryData(queryKey, result);
      return result;
    },
    onSuccess: (result) => {
      setRegenerateOpen(false);
      void client.invalidateQueries({ queryKey: ["website-architecture", businessId] });
      void client.invalidateQueries({ queryKey: ["website-architecture-tags", businessId] });
      if (result.page_id !== pageId) {
        const origin = search.get("architectureOrigin");
        const tab = search.get("architectureTab");
        router.replace(architectureRequestHref(businessId, result.page_id, search, {
          title: pageTitle,
          slug: fromOptimizeTab ? optimizePath : pageSlug,
          run: optimize ? "optimize" : "generate",
          v2Scope: origin === "v2" ? tab === "optimize" ? "optimize" : "new-pages" : undefined,
        }));
      }
    },
    onSettled: () => { regenerateLock.current = false; },
  });
  const stage = artifact?.current?.stage;
  const paused = v2 && artifact.current?.status === "needs_answers";
  const processing = isArchitectureContentRunning(artifact);
  const destination = status === "success" ? artifact?.resolved_page_id : null;
  const handoffHref = isArchitecturePageId(destination) && destination !== pageId && search.get("architectureHandoff") !== "1"
    ? architectureRequestHref(businessId, destination, search, { run: "generate", handoff: true })
    : null;
  const shouldRefreshList = status === "success" || status === "error" ||
    (artifact?.origin === "ad_hoc" && stage !== undefined && stage !== "adhoc");

  useLayoutEffect(() => {
    // Replacing a long question form with progress or the result can leave the
    // viewport scrolled to the old submit button.
    if (!paused && status && scrollRegion.current) scrollRegion.current.scrollTop = 0;
  }, [paused, scrollRegion, status]);

  useEffect(() => {
    if (shouldRefreshList) {
      void client.invalidateQueries({ queryKey: ["website-architecture", businessId] });
      void client.invalidateQueries({ queryKey: ["website-architecture-tags", businessId] });
    }
  }, [businessId, client, shouldRefreshList, status]);

  useEffect(() => {
    if (!handoffHref || followed.current === handoffHref) return;
    followed.current = handoffHref;
    router.replace(handoffHref);
  }, [handoffHref, router]);

  const { reportPage, fieldTags, previewRef } = useCopydesk();
  const editable = v2 && artifact.current?.status === "success" && Boolean(artifact.assembly?.sections?.length);
  const pageVersion = artifact?.page_version;
  const editBlockedReason = processing || paused
    ? COPYDESK_RUNNING
    : pageVersion === undefined ? COPYDESK_NO_VERSION : null;
  const tracksEdits = editable || processing || paused;
  useEffect(() => {
    reportPage(tracksEdits ? { pageVersion, blockedReason: editBlockedReason } : null);
  }, [editBlockedReason, pageVersion, reportPage, tracksEdits]);

  useEffect(() => {
    onArtifact(artifact ?? null);
  }, [artifact, onArtifact]);

  const headingTitle = pageTitle || pageSlug || "Page preview";
  const regenerateTarget = [pageTitle, pageSlug && pageSlug !== pageTitle ? pageSlug : undefined]
    .filter(Boolean)
    .join(" · ") || regenerateUrl || "Page preview";

  const round = paused ? artifact.questions : null;
  if (round && Array.isArray(round.questions) && round.questions.length) {
    return (
      <>
        <PreviewBack href={backHref} />
        <PreviewTitle title={headingTitle} />
        <ArchitectureQuestions
          key={JSON.stringify([round.stage, round.asked_at, round.questions])}
          round={round}
          submit={(answers) => submitAnswers(pageId, answers)}
          refresh={async () => (await query.refetch()).isSuccess}
          reading={query.isFetching}
          readFailed={query.isError}
        />
        <ArchitectureQuestionHistory rounds={rounds} />
      </>
    );
  }

  if (query.isError || paused) {
    return (
      <section className="space-y-3 border-b pb-5">
        <PreviewBack href={backHref} />
        <PreviewTitle title={headingTitle} />
        <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
          <CircleAlert aria-hidden className="size-4 shrink-0" />
          {architectureRequestError(query.error, paused ? "The questions for this request could not be loaded." : "Couldn’t check this page.")}
        </p>
        <Button
          variant="outline"
          size="sm"
          className="transition-colors focus-visible:ring-2 focus-visible:ring-foreground active:opacity-80 disabled:opacity-60 motion-reduce:transition-none"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          {query.isFetching ? <MassicAmoebaLoader size={16} label={null} /> : null}
          {query.isFetching ? "Checking…" : "Check again"}
        </Button>
      </section>
    );
  }
  if (handoffHref || processing || query.isPending) {
    const message = handoffHref ? "Opening the matching page…" : processing
      ? (v2 && stage && STAGE_MESSAGES[stage]) || (optimize ? "Optimizing page…" : "Generating page…")
      : "Loading preview…";
    return (
      <>
        <PreviewBack href={backHref} />
        <PreviewLoading title={pageTitle || pageSlug} message={message} />
        <ArchitectureQuestionHistory rounds={rounds} />
      </>
    );
  }

  const noChange = v2 && artifact.current?.status === "no_change";
  const canRegenerate = canPublish && (Boolean(regenerateUrl) || artifact.origin !== "published_page");
  const failure = status === "error";
  const reasons = artifact?.current?.reasons ?? [];
  let resultMessage = "This page has no generated content yet.";
  if (destination != null) {
    resultMessage = "Massic couldn’t open the matching page. Return to Web to find the page in the list.";
  } else if (failure) {
    resultMessage = reasons.map(({ code }) => FAILURE_MESSAGES.get(code)).find(Boolean) ??
      "Massic couldn’t finish this request. Return to Web to try again.";
  } else if (noChange) {
    resultMessage = "No changes needed. Massic reviewed the request and left the page as it was.";
  }
  const insights = getPageInsights(artifact);

  return (
    <>
      {artifact && status === "success" && !noChange && destination == null ? (
        <PageWidgetsProvider businessId={businessId} pageId={pageId} artifact={artifact} enabled={canPublish}
          editable={editable && !regenerate.isPending && !editBlockedReason}>
        <ArchitectureImagesProvider businessId={businessId} pageId={pageId} artifact={artifact}
          enabled={editable && fieldTags.enabled}
          blockedReason={editBlockedReason ?? (artifact.initiated_at ? null : IMAGES_NEED_RELOAD)}>
        <WebsiteArchitectureRenderer artifact={artifact} site={site} pageTitle={pageTitle}
          previewRef={editable ? previewRef : undefined} fieldTags={fieldTags} banner={<ChangesBar />}
          docHeader={v2 && artifact.assembly ? (
            <ArchitectureMetaStrip
              businessId={businessId}
              pageId={pageId}
              artifact={artifact}
              site={site}
              enabled={editable && fieldTags.enabled}
              blockedReason={editBlockedReason ?? (artifact.initiated_at ? null : IMAGES_NEED_RELOAD)}
            />
          ) : undefined}
          footer={rounds.length > 0 ? <div className="border-t border-general-border px-4 py-5 sm:px-8"><ArchitectureQuestionHistory rounds={rounds} /></div> : undefined}
          toolbarStart={
          <div className="flex min-w-0 items-center gap-2">
            <PreviewBack href={backHref} />
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Typography
                  variant="h4"
                  className="min-w-0 text-[15px] leading-5 font-medium text-general-foreground [overflow-wrap:anywhere]"
                >
                  {pageTitle || pageSlug || "Page"}
                </Typography>
                {liveUrl && (
                  <Badge variant="outline" className="shrink-0 rounded-sm border-emerald-200 bg-emerald-50 px-1.5 py-0 text-[11px] leading-4 text-emerald-700">
                    Live
                  </Badge>
                )}
              </div>
              {pageSlug && (liveUrl || (pageTitle && pageSlug !== pageTitle)) && (
                <p className="text-xs leading-4 text-general-muted-foreground [overflow-wrap:anywhere]">
                  <span>{showLiveUrl ? "Live URL" : "Suggested slug"}</span>
                  <span aria-hidden className="mx-1.5 text-general-muted-foreground/50">·</span>
                  {liveUrl ? (
                    <a
                      href={liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={liveUrl}
                      className="rounded-[2px] text-general-secondary-foreground/80 underline underline-offset-2 hover:text-general-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {pageSlug}
                    </a>
                  ) : (
                    <span className="text-general-secondary-foreground/80">{pageSlug}</span>
                  )}
                </p>
              )}
            </div>
          </div>
        } docStartActions={
          <>
            {editable && <HelpMeWriteButton />}
            {v2 && artifact.assembly && canPublish && <PageMapSettings businessId={businessId} artifact={artifact} />}
          </>
        } docEndActions={
          canRegenerate && (
            <Dialog open={regenerateOpen} onOpenChange={(open) => {
              if (regenerateLock.current) return;
              if (open) regenerate.reset();
              setRegenerateOpen(open);
            }}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DialogTrigger asChild>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label="Regenerate page">
                      <RotateCcw aria-hidden className="size-4" />
                    </Button>
                  </DialogTrigger>
                </TooltipTrigger>
                <TooltipContent>Regenerate page</TooltipContent>
              </Tooltip>
              {regenerateOpen && (
                <ArchitectureInstructionsDialog
                  title="Regenerate page"
                  target={regenerateTarget}
                  action="Regenerate"
                  mode={artifact.mode ?? "auto"}
                  starting={regenerate.isPending}
                  startError={regenerate.error}
                  submit={(instructions, mode) => {
                    if (regenerateLock.current || !guardGenerate()) return;
                    regenerateLock.current = true;
                    regenerate.mutate({ instructions, mode });
                  }}
                />
              )}
            </Dialog>
          )
        } actions={
          <>
            {canPublish && <SanityWebV2Publish key={pageId} businessId={businessId} artifact={artifact} publication={publication} />}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="More options"
                  aria-pressed={activeInsightsTab !== null}
                  className={cn(activeInsightsTab !== null && "bg-secondary")}
                >
                  <MoreHorizontal aria-hidden className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                {insightTabs.map(({ id, label, icon: Icon }) => (
                  <DropdownMenuItem
                    key={id}
                    className="cursor-pointer justify-between gap-2"
                    onSelect={() => onOpenInsights(id)}
                  >
                    <span className="flex items-center gap-2">
                      <Icon aria-hidden className="size-4 text-general-muted-foreground" />
                      {label}
                    </span>
                    <span className="text-xs tabular-nums text-general-muted-foreground">
                      {insights[id].length}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        } />
        </ArchitectureImagesProvider>
        </PageWidgetsProvider>
      ) : (
        <>
          <section className="space-y-2 border-b pb-5">
            <PreviewBack href={backHref} />
            <PreviewTitle title={headingTitle} />
            <p role={failure || destination != null ? "alert" : "status"} className="text-sm text-foreground/75">
              {resultMessage}
            </p>
          </section>
          <ArchitectureQuestionHistory rounds={rounds} />
        </>
      )}
    </>
  );
}

function PreviewBack({ href }: { href: string }) {
  return (
    <Button asChild variant="ghost" size="icon" className="h-8 w-8 shrink-0">
      <Link href={href} aria-label="Back"><ArrowLeft aria-hidden className="h-4 w-4" /></Link>
    </Button>
  );
}

function PreviewTitle({ title }: { title: string }) {
  return <h1 className="min-w-0 break-words text-2xl font-medium tracking-tight sm:text-3xl">{title}</h1>;
}

function PreviewLoading({ title, message }: { title?: string; message: string }) {
  return (
    <section className="space-y-5">
      <header className="space-y-2">
        {title ? <PreviewTitle title={title} /> : <Skeleton aria-hidden className="h-8 w-2/3 max-w-72 motion-reduce:animate-none" />}
        <p role="status" className="flex items-center gap-2 text-sm text-foreground/75">
          <MassicAmoebaLoader size={20} label={null} />
          {message}
        </p>
      </header>
      <div aria-hidden className="space-y-5 rounded-lg border bg-background px-4 py-6 sm:px-8">
        <Skeleton className="h-8 w-2/3 max-w-sm motion-reduce:animate-none" />
        <div className="space-y-2.5">
          <Skeleton className="h-4 w-full max-w-xl motion-reduce:animate-none" />
          <Skeleton className="h-4 w-5/6 max-w-lg motion-reduce:animate-none" />
        </div>
        <div className="space-y-3 border-t pt-5">
          <Skeleton className="h-5 w-2/5 max-w-48 motion-reduce:animate-none" />
          <Skeleton className="h-4 w-full max-w-xl motion-reduce:animate-none" />
          <Skeleton className="h-4 w-3/4 max-w-md motion-reduce:animate-none" />
        </div>
      </div>
    </section>
  );
}
