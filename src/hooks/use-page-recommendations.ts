import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/hooks/use-api";

export type RecommendationAction = "OPTIMIZE" | "CONSOLIDATE" | "RETIRE";

export const RECOMMENDATION_STATUSES = [
  "OPEN",
  "IN_PROGRESS",
  "COMPLETED",
  "CLOSED_NO_CHANGE",
  "CLOSED_NOT_QUALIFIED",
  "DECLINED",
] as const;
export type RecommendationStatus = (typeof RECOMMENDATION_STATUSES)[number];

export type RecommendationPriority = "P1" | "P2" | "P3";
export type ApprovalStatus = "NOT_REQUIRED" | "PENDING" | "APPROVED" | "DECLINED";
export type ApprovalDecision = "APPROVED" | "DECLINED";

/** Stored jsonb the API passes through unchanged; rendered generically. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type JsonObject = { [key: string]: JsonValue };

export interface RecommendationPageRef {
  sitePageId: string;
  path: string | null;
}

interface RecommendationLifecycle {
  approvedBy: string | null;
  approvedAt: string | null;
  closedReason: string | null;
  statusChangedAt: string | null;
  previousRecommendationId: string | null;
}

interface RecommendationBase {
  id: string;
  action: RecommendationAction;
  reason: string;
  priority: RecommendationPriority | null;
  status: RecommendationStatus;
  approvalStatus: ApprovalStatus;
  rank: number | null;
  detectedAt: string;
  evaluatedAt: string;
  stale: boolean;
  page: RecommendationPageRef;
}

export interface RecommendationListItem extends RecommendationBase, RecommendationLifecycle {
  survivor: RecommendationPageRef | null;
  /** Pages merging into the survivor; empty for Optimize. */
  sources: RecommendationPageRef[];
  severity: number | null;
  affectedImpressions: number | null;
  instructionCodes: string[];
}

export interface RecommendationInstruction {
  code: string;
  text: string;
  tier?: string | null;
}

/** The compact classification attached to a recommendation. */
export interface CompactClassification {
  classification: string;
  tier: string | null;
  priority: string | null;
  rank: number | null;
  relatedPageId: string | null;
  evaluatedAt: string;
}

/** A page merging into the survivor, with its own numbers and searches. */
export interface RecommendationSource extends RecommendationPageRef {
  metrics?: JsonObject;
  uniqueQueries?: JsonObject[];
}

export interface RecommendationRedirect {
  from: string;
  to: string;
  status: number;
}

export interface RecommendationDetail extends RecommendationBase, RecommendationLifecycle {
  libraryVersion: string | null;
  rulesetVersion: string | null;
  issue: { reason: string; metrics: JsonObject };
  secondaryTiers: string[];
  secondarySignals: JsonValue[];
  queries: JsonObject[];
  lostQueries?: JsonObject[];
  instructions: RecommendationInstruction[] | null;
  context: { exposure: JsonObject | null; supportingFindings: JsonValue[] };
  constraints: string[];
  survivor?: RecommendationPageRef | null;
  sources?: RecommendationSource[];
  redirects?: RecommendationRedirect[];
  closedEvidence: JsonObject | null;
  evidence: JsonObject;
  history: {
    id: string;
    action: RecommendationAction;
    reason: string;
    status: RecommendationStatus;
    closedReason: string | null;
    detectedAt: string;
    statusChangedAt: string | null;
  }[];
  classification: CompactClassification | null;
}

/** A page's full stored classification. */
export interface ClassificationRecord {
  classification: "OPTIMIZE" | "CONSOLIDATE" | "RETIRE" | "NONE";
  tier: string | null;
  priority: RecommendationPriority | null;
  rank: number | null;
  relatedPage: RecommendationPageRef | null;
  pageType: string;
  evidence: JsonObject;
  diagnostics: JsonObject;
  streaks: JsonObject;
  rulesetVersion: string;
  evaluatedAt: string;
}

export interface PageClassificationResult {
  page: RecommendationPageRef;
  classification: ClassificationRecord | null;
  recommendations: RecommendationDetail[];
}

export interface RecommendationWarning {
  code: string;
  detail?: JsonObject;
}

export interface RecommendationSummary {
  evaluatedAt: string | null;
  rulesetVersion: string | null;
  activeByAction: Record<RecommendationAction, number>;
  activeByPriority: Record<RecommendationPriority, number>;
  byStatus: Record<RecommendationStatus, number>;
  lastRun: {
    classifications?: Record<string, number>;
    recommendations?: Record<string, number>;
  } | null;
  warnings: RecommendationWarning[];
}

export interface FunnelReason {
  code: string;
  count: number;
}

export interface FunnelStage {
  key: string;
  label: string;
  dropped: number;
  remaining: number;
  reasons: FunnelReason[];
}

export interface FunnelTier {
  tier: string;
  evaluated: number;
  passed: number;
  failed: FunnelReason[];
}

/** Where every classified page stopped in the latest run, and what recommendations made of it. */
export interface ClassificationFunnel {
  evaluatedAt: string | null;
  rulesetVersion: string | null;
  totalPages: number;
  classifications: Record<"NONE" | "OPTIMIZE" | "CONSOLIDATE" | "RETIRE", number>;
  optimize: {
    gates: FunnelStage[];
    evaluated: number;
    tiers: FunnelTier[];
    flagged: number;
    flaggedByTier: Record<string, number>;
  };
  consolidate: {
    gates: FunnelStage[];
    evaluated: number;
    pairOutcomes: FunnelReason[];
    flagged: number;
  };
  recommendations: RecommendationSummary;
}

export interface RecommendationListResult {
  recommendations: RecommendationListItem[];
  total: number;
  pagination: { page: number; limit: number; totalPages: number };
}

/** A page the latest run skipped, with what its last status check saw. */
export interface SkippedPage {
  sitePageId: string;
  path: string;
  statusCode: number | null;
  outcome: string | null;
  finalUrl: string | null;
  canonicalUrl: string | null;
  checkedAt: string | null;
}

export interface SkippedPagesResult {
  code: string;
  pages: SkippedPage[];
  total: number;
  pagination: { page: number; limit: number; totalPages: number };
}

export interface RecommendationListParams {
  action?: RecommendationAction;
  /** Tier (T1–T4) or CONSOLIDATE_PAIR. */
  reason?: string;
  /** Omitted means the API default: open and in-progress. */
  statuses?: readonly RecommendationStatus[];
  page: number;
  limit: number;
}

interface ApiEnvelope<T> {
  data: T;
  err: boolean;
  message: string;
}

const STALE_TIME = 60 * 1000;
const REQUEST_TIMEOUT = 30000;
const QUERY_ROOT = "page-recommendations";

async function getRecommendations<T>(path: string, signal: AbortSignal): Promise<T> {
  const res = await api.get<ApiEnvelope<T>>(`/page-recommendations${path}`, "node", {
    timeout: REQUEST_TIMEOUT,
    signal,
  });
  return res.data;
}

export function usePageRecommendationSummary(businessId: string | null) {
  return useQuery<RecommendationSummary>({
    queryKey: [QUERY_ROOT, "summary", businessId],
    queryFn: ({ signal }) =>
      getRecommendations(`/summary?${new URLSearchParams({ businessId: businessId as string })}`, signal),
    enabled: Boolean(businessId),
    staleTime: STALE_TIME,
  });
}

export function useClassificationFunnel(businessId: string | null, { enabled = true }: { enabled?: boolean } = {}) {
  return useQuery<ClassificationFunnel>({
    queryKey: [QUERY_ROOT, "funnel", businessId],
    queryFn: ({ signal }) =>
      getRecommendations(`/funnel?${new URLSearchParams({ businessId: businessId as string })}`, signal),
    enabled: Boolean(businessId) && enabled,
    staleTime: STALE_TIME,
  });
}

/** Pages the latest run skipped at one check (`code`, e.g. TOO_NEW), by path. */
export function useSkippedPages(businessId: string | null, code: string | null, page: number, limit: number) {
  const query = new URLSearchParams({
    businessId: businessId ?? "",
    code: code ?? "",
    page: String(page),
    limit: String(limit),
  }).toString();
  return useQuery<SkippedPagesResult>({
    queryKey: [QUERY_ROOT, "skipped", businessId, query],
    queryFn: ({ signal }) => getRecommendations(`/skipped?${query}`, signal),
    enabled: Boolean(businessId && code),
    placeholderData: keepPreviousData,
    staleTime: STALE_TIME,
  });
}

export function usePageRecommendationList(
  businessId: string | null,
  params: RecommendationListParams,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const search = new URLSearchParams({
    businessId: businessId ?? "",
    page: String(params.page),
    limit: String(params.limit),
  });
  if (params.action) search.set("action", params.action);
  if (params.reason) search.set("reason", params.reason);
  if (params.statuses?.length) search.set("status", params.statuses.join(","));
  const query = search.toString();
  return useQuery<RecommendationListResult>({
    queryKey: [QUERY_ROOT, "list", businessId, query],
    queryFn: ({ signal }) => getRecommendations(`?${query}`, signal),
    enabled: Boolean(businessId) && enabled,
    placeholderData: keepPreviousData,
    staleTime: STALE_TIME,
  });
}

export function usePageClassification(
  businessId: string | null,
  pageId: string | null,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery<PageClassificationResult>({
    queryKey: [QUERY_ROOT, "classification", businessId, pageId],
    queryFn: ({ signal }) =>
      getRecommendations(
        `/classification?${new URLSearchParams({ businessId: businessId as string, sitePageId: pageId as string })}`,
        signal,
      ),
    enabled: Boolean(businessId && pageId) && enabled,
    staleTime: STALE_TIME,
  });
}

/** Records a Consolidate approval decision and refreshes every recommendation read. */
export function useRecommendationApproval() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, decision, sourcePageIds }: { id: string; decision: ApprovalDecision; sourcePageIds: string[] }) => {
      const res = await api.patch<ApiEnvelope<unknown>>(
        `/page-recommendations/${encodeURIComponent(id)}/approval`,
        "node",
        { decision, sourcePageIds },
        { timeout: REQUEST_TIMEOUT },
      );
      return res.data;
    },
    onSuccess: (_data, { decision }) => {
      toast.success(decision === "APPROVED" ? "Recommendation approved" : "Recommendation declined");
      queryClient.invalidateQueries({ queryKey: [QUERY_ROOT] });
    },
    onError: (error: { response?: { data?: { message?: string } } }) => {
      toast.error(error.response?.data?.message || "The decision could not be saved. Try again.");
      // A refused decision often means the pages changed, so show the current ones.
      queryClient.invalidateQueries({ queryKey: [QUERY_ROOT] });
    },
  });
}
