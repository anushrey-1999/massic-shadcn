"use client";

import { useRouter } from "next/navigation";
import { CircleAlert, ExternalLink, Loader2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  PagePublishActionsButton, PagePublishConnect, PagePublishDialog, PagePublishDialogBody,
  PagePublishDialogFooter, PagePublishLoading,
} from "@/components/organisms/web-page-actions/page-publish-dialog";
import { PlatformIcon } from "@/components/organisms/WebChannels/platform-icon";
import { api } from "@/hooks/use-api";
import { useSanityConnection } from "@/hooks/use-sanity-connector";
import { cn } from "@/lib/utils";
import type { ArchitectureContentArtifact } from "@/types/website-architecture-content-types";
import { useArchitectureImages } from "./images/architecture-images-context";
import { PageImagesChecklist } from "./images/page-images-checklist";
import { usePageWidgets } from "./page-widgets";
import type { SectionWidgets } from "@/hooks/use-map-resource";

type Mode = "draft" | "live";
type Status = "queued" | "writing" | "draft" | "published" | "verified" | "unverified" | "failed" | "restored" | "discarded";
type Operation = {
  id: string;
  status: Status;
  path: string;
  url: string;
  studioUrl: string | null;
  revision: string | null;
  committed: boolean;
  issue: string | null;
  warnings?: string[];
  deployment: "requested" | "failed" | "verified" | null;
  canRollback: boolean;
};
type PublishingStatus = { enabled: boolean; destinationEnabled: boolean; operation: Operation | null; liveUrl?: string | null };
type Review = {
  reviewId: string;
  widgetFingerprint?: string;
  widgets?: Record<string, SectionWidgets>;
  path: string;
  url: string;
  dataset: string;
  fields: string[];
  values: Record<string, string | number>;
  warnings: string[];
  documentType: string;
  sourcePath: string | null;
  redirectFrom: string | null;
  nativeReplacement: boolean;
  publishMode?: "new" | "in-place" | "replacement";
  mediaCount: number;
};
type ApiResponse<T> = { success: boolean; data: T };
type Tone = "live" | "draft" | "warning" | "error" | "neutral";

const endpoint = "/cms/sanity/web-v2";
const statuses: Record<Status, { label: string; tone: Tone; progress?: string }> = {
  queued: { label: "Queued", tone: "neutral", progress: "Queued for publishing…" },
  writing: { label: "Saving", tone: "neutral", progress: "Saving to Sanity…" },
  draft: { label: "Draft", tone: "draft" },
  published: { label: "Publishing", tone: "neutral", progress: "Saved in Sanity. Checking your site…" },
  verified: { label: "Live", tone: "live" },
  unverified: { label: "Not verified", tone: "warning" },
  failed: { label: "Failed", tone: "error" },
  restored: { label: "Restored", tone: "neutral" },
  discarded: { label: "Draft discarded", tone: "neutral" },
};
const toneClasses: Record<Tone, string> = {
  live: "border-emerald-200 bg-emerald-50 text-emerald-700",
  draft: "border-transparent bg-secondary text-secondary-foreground",
  warning: "border-amber-200 bg-amber-50 text-amber-700",
  error: "border-red-200 bg-red-50 text-red-700",
  neutral: "text-general-muted-foreground",
};
const labels: Record<string, string> = {
  title: "Title", path: "Page path", slug: "Slug", seoTitle: "SEO title", metaTitle: "SEO title",
  seoDescription: "Meta description", metaDescription: "Meta description", massicHero: "Hero",
  sections: "Page sections", body: "Article body", excerpt: "Excerpt", author: "Author", publishDate: "Publication date",
};

function inProgress(status?: Status) {
  return status === "queued" || status === "writing" || status === "published";
}

function isLivePublication(operation?: Operation | null) {
  return Boolean(operation?.committed && operation.revision && ["verified", "published", "unverified", "restored"].includes(operation.status));
}

export function useSanityWebV2Publication(businessId: string, pageId: string, enabled: boolean) {
  const connection = useSanityConnection(enabled ? businessId : null);
  const active = connection.data?.connected ? connection.data.connection : null;
  const connectionId = active?.connectionId;
  const queryKey = ["sanity-web-v2-publication", businessId, connectionId, pageId];
  const status = useQuery({
    queryKey,
    enabled: Boolean(connectionId),
    queryFn: async ({ signal }) => (await api.get<ApiResponse<PublishingStatus>>(
      `${endpoint}/status`, "node", { params: { businessId, connectionId, pageId }, signal },
    )).data,
    refetchInterval: query => inProgress(query.state.data?.operation?.status) ? 3500 : false,
    refetchOnWindowFocus: true,
  });
  const operation = status.data?.operation;
  const liveUrl = isLivePublication(operation) ? operation?.url : status.data?.liveUrl;
  return { connection, active, status, queryKey, liveUrl };
}

type PublicationState = ReturnType<typeof useSanityWebV2Publication>;

function statusLabel(operation: Operation) {
  if (operation.status === "unverified" && !operation.committed) return "Write unconfirmed";
  return statuses[operation.status].label;
}

const modeDescriptions: Record<NonNullable<Review["publishMode"]>, string> = {
  new: "Creates a new page at this URL.",
  "in-place": "Updates the Sanity page already at this URL.",
  replacement: "Serves this page in place of the site’s own page at this URL. You can restore the original.",
};

/** Placeholders left on the page; publishing waits until each has an image. */
function useMissingImages() {
  const count = useArchitectureImages()?.index.placeholders.length ?? 0;
  return { count, label: count ? `${count} image${count === 1 ? "" : "s"} to add before publishing` : undefined };
}

function strings(value: unknown) {
  return Array.isArray(value) ? value.filter((item: unknown): item is string => typeof item === "string") : [];
}

function getError(error: unknown): { message: string; suggestions: string[]; problems: string[]; fix: string | null } {
  const response = isAxiosError(error) ? error.response?.data : null;
  const details = response?.details;
  // The section list already names each unsupported section, so it replaces the generic problem lines.
  const sections = Array.isArray(details?.sections)
    ? details.sections.flatMap((section: { id?: unknown; version?: unknown }) => typeof section?.id === "string"
      ? [`${section.id}${typeof section.version === "string" ? ` (v${section.version})` : ""} isn’t supported by the site.`] : [])
    : [];
  return {
    message: typeof response?.message === "string" ? response.message : "Couldn’t reach the publishing service. Try again.",
    suggestions: strings(details?.suggestions),
    problems: sections.length ? sections : strings(details?.problems),
    fix: typeof details?.fix === "string" ? details.fix : null,
  };
}

// Matches the publishing backend's proposal: a new editorial page is a blog post at /blog/<last segment>.
function initialPath(artifact: ArchitectureContentArtifact) {
  const page = artifact.inputs?.page;
  if (!page?.final_url) return "";
  let path: string;
  try {
    path = new URL(page.final_url, artifact.inputs?.business?.site_url).pathname;
  } catch {
    return "";
  }
  if (artifact.action === "OPTIMIZE" || page.page_type?.toLowerCase() !== "editorial" || /^\/blog\/[^/]+\/?$/.test(path)) {
    return path;
  }
  const slug = (path.split("/").filter(Boolean).pop() ?? "").toLowerCase().normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return slug ? `/blog/${slug}` : path;
}

function CardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer"
      className="flex flex-1 items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-general-secondary hover:text-general-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50">
      {children}<ExternalLink className="size-3.5" />
    </a>
  );
}

function Notice({ tone, children }: { tone: "warning" | "error"; children: ReactNode }) {
  return (
    <div role="alert" className={cn("flex items-start gap-2 rounded-md border p-3 text-xs",
      tone === "error" ? "border-destructive/30 bg-destructive/5 text-destructive" : "border-amber-200 bg-amber-50 text-amber-900")}>
      <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
      <div className="min-w-0 flex-1 space-y-2 wrap-break-word">{children}</div>
    </div>
  );
}

export function SanityWebV2Publish({ businessId, artifact, publication }: {
  businessId: string; artifact: ArchitectureContentArtifact; publication: PublicationState;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { connection, active } = publication;
  const maps = usePageWidgets();
  const widgets = maps?.needsResolution ? maps.state : undefined;
  const missingImages = useMissingImages();
  const channels = () => {
    setOpen(false);
    router.push(`/business/${businessId}/web/v2?tab=settings`);
  };

  return active ? (
    // Drop reviews when the artifact or its selected snapshots change, not on unrelated library edits.
    <ConnectedPublish key={JSON.stringify([active.connectionId, artifact.page_id, artifact.initiated_at, artifact.page_version, widgets?.fingerprint])}
      businessId={businessId} connectionId={active.connectionId}
      baseUrl={active.metadata?.previewBaseUrl || active.siteUrl} dataset={active.metadata?.dataset}
      artifact={artifact} publication={publication} open={open} setOpen={setOpen} onConnect={channels} />
  ) : (
    <>
      <PagePublishActionsButton onClick={() => setOpen(true)}
        attention={missingImages.count} attentionLabel={missingImages.label} />
      <PagePublishDialog open={open} onOpenChange={setOpen} contentLabel="page">
        <PagePublishDialogBody>
          {connection.isPending ? <PagePublishLoading /> : connection.isError ? (
            <div className="space-y-3 rounded-lg bg-background p-4">
              <p role="alert" className="text-sm">Massic couldn’t check the Sanity connection.</p>
              <Button variant="outline" disabled={connection.isFetching} onClick={() => void connection.refetch()}>
                {connection.isFetching ? "Checking…" : "Try again"}
              </Button>
            </div>
          ) : <PagePublishConnect onConnect={channels} message="Connect Sanity to publish Web V2 pages." actionLabel="Connect Sanity" />}
        </PagePublishDialogBody>
      </PagePublishDialog>
    </>
  );
}

function ConnectedPublish({
  businessId, connectionId, baseUrl, dataset, artifact, publication, open, setOpen, onConnect,
}: {
  businessId: string; connectionId: string; baseUrl?: string | null; dataset?: string | null;
  artifact: ArchitectureContentArtifact; publication: PublicationState; open: boolean; setOpen: (value: boolean) => void; onConnect: () => void;
}) {
  const client = useQueryClient();
  const pageId = artifact.page_id;
  const maps = usePageWidgets();
  const widgetFingerprint = maps?.needsResolution ? maps.state?.fingerprint : undefined;
  const matchesPreview = (next: Review) => maps?.needsResolution
    ? !!widgetFingerprint && next.widgetFingerprint === widgetFingerprint &&
      maps.state && Object.keys(next.widgets ?? {}).length === Object.keys(maps.state.widgets).length &&
      maps.state.sections.every(section => section.status === "omitted"
        ? !next.widgets?.[section.sectionId]?.location_map
        : !!next.widgets?.[section.sectionId]?.location_map)
    : !Object.keys(next.widgets ?? {}).length;
  const destination = { businessId, connectionId };
  const { status, queryKey } = publication;
  const [path, setPath] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("live");
  const [review, setReview] = useState<Review | null>(null);
  const [requestKey, setRequestKey] = useState("");
  const [formError, setFormError] = useState<ReturnType<typeof getError> | null>(null);
  const [confirmRollback, setConfirmRollback] = useState(false);

  const operation = status.data?.operation;
  const currentPath = path ?? (operation?.status === "restored" ? initialPath(artifact) : operation?.path || initialPath(artifact));
  const canPublish = status.data?.destinationEnabled === true;
  const rememberOperation = (next: Operation) => {
    client.setQueryData<PublishingStatus>(queryKey, previous => ({
      enabled: true, destinationEnabled: true, operation: next,
      liveUrl: isLivePublication(previous?.operation) ? previous?.operation?.url : previous?.liveUrl,
    }));
    setReview(null);
    setConfirmRollback(false);
    setFormError(null);
    void client.invalidateQueries({ queryKey });
  };

  const preflight = useMutation({
    mutationFn: async (mode: Mode) => (await api.post<ApiResponse<Review>>(`${endpoint}/preflight`, "node", {
      ...destination, pageId, mode, ...(widgetFingerprint && { widgetFingerprint }),
      ...(currentPath.trim() ? { path: currentPath.trim() } : {}),
    }, { timeout: 60_000 })).data,
    onSuccess: next => {
      if (!matchesPreview(next)) {
        setFormError({ message: "Map locations changed. Check the preview and review again.", suggestions: [], problems: [], fix: null });
        maps?.reload();
        return;
      }
      setReview(next);
      setPath(next.path);
      setRequestKey(crypto.randomUUID());
    },
    onError: err => {
      setFormError(getError(err));
      if (isAxiosError(err) && [409, 422].includes(err.response?.status ?? 0)) maps?.reload();
    },
  });
  const submit = useMutation({
    mutationFn: async () => (await api.post<ApiResponse<Operation>>(`${endpoint}/submit`, "node", {
      ...destination, reviewId: review?.reviewId, idempotencyKey: requestKey,
    })).data,
    onSuccess: rememberOperation,
    onError: err => {
      setFormError(getError(err));
      if (isAxiosError(err) && [409, 422].includes(err.response?.status ?? 0)) {
        setReview(null);
        maps?.reload();
      }
      void client.invalidateQueries({ queryKey });
    },
  });
  const rollback = useMutation({
    mutationFn: async () => (await api.post<ApiResponse<Operation>>(`${endpoint}/rollback`, "node", {
      ...destination, operationId: operation?.id, idempotencyKey: requestKey,
    })).data,
    onSuccess: rememberOperation,
    onError: err => setFormError(getError(err)),
  });

  const missingImages = useMissingImages();
  const imagesSaving = useArchitectureImages()?.saving ?? false;
  const busy = preflight.isPending || submit.isPending || rollback.isPending;
  const working = inProgress(operation?.status);
  const publishBlocked = busy || imagesSaving || missingImages.count > 0 || !maps || !!maps.blocked;
  const optimize = artifact.action === "OPTIMIZE";
  const hasLivePage = isLivePublication(operation);
  const hasDraft = operation?.status === "draft";
  const publishLabel = hasLivePage ? "Republish Live" : "Publish Live";
  const draftLabel = hasDraft || hasLivePage ? "Update Draft" : "Publish Draft";
  const openDialog = (next: boolean) => {
    if (busy) return;
    setOpen(next);
    setPath(null);
    setReview(null);
    setFormError(null);
    setConfirmRollback(false);
    if (next) void status.refetch();
  };
  const edit = (next: string) => {
    setPath(next);
    setReview(null);
    setFormError(null);
  };
  const check = (next: Mode) => {
    if (publishBlocked) return;
    setMode(next);
    setFormError(null);
    preflight.mutate(next);
  };
  let proposedUrl: string | undefined;
  if (baseUrl && currentPath.startsWith("/") && !currentPath.startsWith("//")) {
    try { proposedUrl = new URL(currentPath, baseUrl).href; } catch { /* The reviewed URL comes from the server. */ }
  }
  const contentLabel = review?.documentType === "blogPost" ? "blog post" : "page";
  const pageTitle = artifact.assembly?.page?.h1;
  const seoTitle = artifact.assembly?.meta?.title_tag;
  const state = operation ? statuses[operation.status] : null;
  const showStudio = Boolean(operation?.studioUrl && (hasLivePage || hasDraft));
  const showLive = Boolean(hasLivePage && operation?.url);

  const errorBox = formError && (
    <Notice tone="error">
      <p>{formError.message}</p>
      {!!formError.problems.length && (
        <ul className="list-disc pl-4">{formError.problems.map((problem, index) => <li key={index}>{problem}</li>)}</ul>
      )}
      {formError.fix && <p><span className="font-medium">Fix: </span>{formError.fix}</p>}
      {!!formError.suggestions.length && (
        <div className="space-y-1.5">
          {formError.suggestions.map(suggestion => (
            <Button key={suggestion} size="sm" variant="outline" className="h-auto w-full justify-start whitespace-normal break-all bg-background text-left"
              disabled={busy} onClick={() => edit(suggestion)}>Use {suggestion}</Button>
          ))}
        </div>
      )}
    </Notice>
  );

  return (
    <>
      <PagePublishActionsButton onClick={() => openDialog(true)}
        attention={missingImages.count} attentionLabel={missingImages.label} />
      <PagePublishDialog open={open} onOpenChange={openDialog} busy={busy} contentLabel="page">
        <PagePublishDialogBody>
          {status.isPending ? <PagePublishLoading /> : status.isError ? (
            <div className="space-y-3 rounded-lg bg-background p-4">
              <p role="alert" className="text-sm">Massic couldn’t load the publishing status.</p>
              <Button variant="outline" disabled={status.isFetching} onClick={() => void status.refetch()}>
                {status.isFetching ? "Checking…" : "Try again"}
              </Button>
            </div>
          ) : !canPublish ? (
            <div className="space-y-3 rounded-lg bg-background p-4">
              <div className="space-y-1">
                <p className="text-sm font-medium">
                  {status.data?.enabled === false ? "Web V2 publishing is turned off" : "Check Sanity before publishing"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {status.data?.enabled === false
                    ? "Web V2 publishing is turned off for this business."
                    : <>Run the publishing checks for {dataset ? <span className="font-mono">{dataset}</span> : "this dataset"} in Web channels, then publish.</>}
                </p>
              </div>
              {status.data?.enabled !== false && <Button variant="outline" onClick={onConnect}>Open web channels</Button>}
            </div>
          ) : (
            <div className="min-w-0 space-y-4 rounded-lg bg-muted/20 py-4">
              {!working && <PageImagesChecklist />}
              <div className="space-y-2">
                <div className="overflow-hidden rounded-lg border border-general-border bg-background">
                  <div className="flex items-center gap-3 p-3">
                    <PlatformIcon platform="sanity" className="size-9 rounded-md" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">Sanity</p>
                      <p className="truncate font-mono text-xs text-muted-foreground">{dataset || "Configured dataset"}</p>
                    </div>
                    <Badge variant="outline" className={cn("shrink-0 gap-1 font-medium", toneClasses[state?.tone ?? "neutral"])}>
                      {working && <Loader2 className="size-3 animate-spin" />}
                      {operation ? statusLabel(operation) : "Not published"}
                    </Badge>
                  </div>
                  {(showLive || showStudio) && (
                    <div className="flex divide-x divide-general-border border-t border-general-border">
                      {showLive && operation && <CardLink href={operation.url}>View live page</CardLink>}
                      {showStudio && operation?.studioUrl && <CardLink href={operation.studioUrl}>Open in Sanity Studio</CardLink>}
                    </div>
                  )}
                </div>
                {working && state?.progress && (
                  <p role="status" className="text-xs text-muted-foreground">{state.progress}</p>
                )}
                {optimize && !hasLivePage && !working && (
                  <p className="text-xs text-muted-foreground">Publishing live replaces the content at the existing page URL.</p>
                )}
              </div>

              {(operation?.issue || operation?.deployment === "failed") && (
                <Notice tone={operation.status === "failed" ? "error" : "warning"}>
                  {operation.issue && <p>{operation.issue}</p>}
                  {operation.deployment === "failed" && <p>The site deployment didn’t start. Republish to try again.</p>}
                </Notice>
              )}
              {operation?.status === "verified" && !!operation.warnings?.length && (
                <Notice tone="warning">
                  <p className="font-medium">The page is live, but search engines may not pick it up correctly:</p>
                  <ul className="list-disc space-y-1 pl-4">
                    {operation.warnings.map((warning, index) => <li key={index}>{warning}</li>)}
                  </ul>
                </Notice>
              )}

              <div className="space-y-3">
                {pageTitle && <div className="space-y-0.5">
                  <span className="text-xs text-muted-foreground">Page title</span>
                  <p className="line-clamp-2 text-sm">{pageTitle}</p>
                </div>}
                {seoTitle && <div className="space-y-0.5">
                  <span className="text-xs text-muted-foreground">SEO title</span>
                  <p className="line-clamp-2 text-sm">{seoTitle}</p>
                </div>}
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground" htmlFor="sanity-web-v2-path">Publish slug</Label>
                <Input id="sanity-web-v2-path" placeholder="/services/example" value={currentPath}
                  disabled={busy || working} onChange={event => edit(event.target.value)} />
                {(proposedUrl || baseUrl) && <p className="break-all font-mono text-xs text-muted-foreground">{proposedUrl || baseUrl}</p>}
              </div>
            </div>
          )}
        </PagePublishDialogBody>
        {maps?.blocked && !confirmRollback && <Notice tone="warning">{maps.blocked}</Notice>}
        {!review && !confirmRollback && errorBox}
        {canPublish && !status.isPending && !status.isError && (
          <PagePublishDialogFooter>
            {operation?.canRollback && !working && (
              <Button variant="ghost" className="text-muted-foreground sm:mr-auto" disabled={busy} onClick={() => {
                setFormError(null);
                setRequestKey(crypto.randomUUID());
                setConfirmRollback(true);
              }}>Restore previous page</Button>
            )}
            {working ? (
              <Button disabled><Loader2 className="size-4 animate-spin" />Publishing…</Button>
            ) : (
              <>
                <Button variant="outline" disabled={publishBlocked} onClick={() => check("draft")}>
                  {preflight.isPending && mode === "draft" ? "Checking…" : draftLabel}
                </Button>
                <Button disabled={publishBlocked} onClick={() => check("live")}>
                  {preflight.isPending && mode === "live" ? "Checking…" : publishLabel}
                </Button>
              </>
            )}
          </PagePublishDialogFooter>
        )}
      </PagePublishDialog>

      <AlertDialog open={Boolean(review || confirmRollback)} onOpenChange={next => {
        if (next || busy) return;
        setReview(null);
        setConfirmRollback(false);
        setFormError(null);
      }}>
        <AlertDialogContent className="flex max-h-[85vh] flex-col overflow-hidden">
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmRollback ? "Restore previous page?" : mode === "draft" ? `${draftLabel} to Sanity?` : `${publishLabel} to Sanity?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmRollback ? "This restores the previous content and URL. If someone edited the page after publishing, Massic will stop the restore."
                : mode === "draft" ? `This saves the ${contentLabel} as a draft. Drafts aren’t visible on your site until you publish live.`
                  : optimize ? `This replaces the live ${contentLabel} at the URL below.` : `This publishes the ${contentLabel} live at the URL below.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {review && (
            <div className="min-h-0 space-y-3 overflow-y-auto">
              <div className="space-y-0.5 rounded-lg border bg-muted/30 p-3">
                <p className="text-xs text-muted-foreground">Publishes to · dataset {review.dataset}</p>
                <p className="break-all font-mono text-sm">{review.url}</p>
              </div>
              {maps?.blocked && <Notice tone="warning">{maps.blocked}</Notice>}
              {maps?.state?.sections.map((section, index) => {
                if (section.status === "omitted") return (
                  <p key={section.sectionId} className="text-sm text-muted-foreground">
                    {section.fallback?.skip ? "Map-only section omitted." : "Map omitted. Contact details will still appear."}
                  </p>
                );
                const location = review.widgets?.[section.sectionId]?.location_map;
                return location && <div key={section.sectionId} className="wrap-anywhere text-sm">
                  <p className="font-medium">Map {index + 1} · {location.name || "Public location"}</p>
                  <p>{location.address}</p>
                  {section.conflict && <p>Review the generated address: {section.generatedAddress}</p>}
                </div>;
              })}
              {(review.publishMode || review.nativeReplacement || review.redirectFrom || (optimize && review.sourcePath) || review.mediaCount > 0) && (
                <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {review.publishMode && <li>{modeDescriptions[review.publishMode]}</li>}
                  {optimize && review.sourcePath && review.sourcePath !== review.path && <li>Replaces the page at <span className="font-mono">{review.sourcePath}</span></li>}
                  {review.nativeReplacement && !review.publishMode && <li>Takes over the existing page at this URL. You can restore it later.</li>}
                  {review.redirectFrom && <li>Adds a permanent redirect from <span className="font-mono">{review.redirectFrom}</span></li>}
                  {review.mediaCount > 0 && <li>Uploads {review.mediaCount} image{review.mediaCount === 1 ? "" : "s"} to Sanity</li>}
                </ul>
              )}
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {review.fields.length ? `Changes (${review.fields.length})` : "No content changes"}
                </p>
                {!!review.fields.length && (
                  <p className="text-sm">{review.fields.map(field => labels[field] || field).join(", ")}</p>
                )}
                {!!Object.keys(review.values).length && (
                  <dl className="grid grid-cols-[minmax(0,120px)_1fr] gap-x-3 gap-y-1.5 rounded-lg border p-3 text-sm">
                    {Object.entries(review.values).map(([field, value]) => (
                      <div key={field} className="contents">
                        <dt className="text-muted-foreground">{labels[field] || field}</dt>
                        <dd className="wrap-break-word">{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
              {!!review.warnings.length && (
                <Notice tone="warning">
                  <ul className="list-disc space-y-1 pl-4">{review.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>
                </Notice>
              )}
            </div>
          )}
          {errorBox}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <Button disabled={confirmRollback ? busy : publishBlocked} onClick={() => {
              setFormError(null);
              if (confirmRollback) rollback.mutate();
              else if (!publishBlocked && review && matchesPreview(review)) submit.mutate();
            }}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              {busy ? "Submitting…" : confirmRollback ? "Confirm Restore" : mode === "draft" ? `Confirm ${draftLabel}` : `Confirm ${publishLabel}`}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
