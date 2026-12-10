"use client";

import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PageVersion } from "@/components/massic-agent/types";
import { isAxiosError } from "axios";
import { useCallback, useMemo } from "react";
import { useApi } from "@/hooks/use-api";
import { websiteArchitectureApiBase } from "@/hooks/use-website-architecture";
import type {
  ArchitectureContentArtifact,
  ArchitectureContentMode,
  ArchitectureContentPostResponse,
  ArchitectureContentTag,
} from "@/types/website-architecture-content-types";

export const ARCHITECTURE_INSTRUCTIONS_LIMIT = 2000;
export const ARCHITECTURE_TAGS_BATCH_LIMIT = 100;
const POLL_INTERVAL_MS = 10000;
const RETRY_DELAY_MS = 2000;

export function architectureContentKey(businessId: string, pageId: string) {
  return ["website-architecture-content", businessId, pageId] as const;
}

export function architectureTagsKey(businessId: string, urls: readonly string[]) {
  return ["website-architecture-tags", businessId, ...urls] as const;
}

function endpoint(businessId: string, target?: { pageId?: string; url?: string }) {
  const params = new URLSearchParams({ business_id: businessId });
  if (target?.pageId !== undefined) params.set("page_id", target.pageId);
  else if (target?.url !== undefined) params.set("url", target.url);
  return `/content/website-architecture?${params}`;
}

function tagsEndpoint(businessId: string) {
  const params = new URLSearchParams({ business_id: businessId });
  return `/content/website-architecture/tags?${params}`;
}

export function isArchitecturePageId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value === value.trim() &&
    value !== "." && value !== ".." && !/[/\\\s]/.test(value);
}

function validateArtifact(artifact: ArchitectureContentArtifact, pageId: string) {
  if (artifact?.page_id !== pageId || !["processing", "success", "error"].includes(artifact.request_status) ||
    (artifact.schema_version === 2 &&
      (!artifact.current || !["pending", "processing", "needs_answers", "success", "no_change", "failed"].includes(artifact.current.status)))) {
    throw new Error("Infer returned an invalid page result.");
  }
  return artifact;
}

export function isArchitectureContentRunning(artifact: ArchitectureContentArtifact | null | undefined) {
  return artifact?.request_status === "processing" &&
    (artifact.schema_version !== 2 || artifact.current?.status === "pending" || artifact.current?.status === "processing");
}

export function architectureRequestError(error: unknown, fallback: string) {
  if (!isAxiosError(error)) return fallback;
  const detail: unknown = error.response?.data?.detail;
  if (detail === "architecture_missing") return "This business needs a website architecture before you can generate a page.";
  if (detail === "A published profile is required.") return "Publish the business profile before generating a page.";
  if (detail === "Page is not in the latest architecture run.") return "This page is no longer in the latest website architecture.";
  if (detail === "The page artifact could not be read.") return "This saved request could not be read. If the problem persists, contact support.";
  if (detail === "File not found" || detail === "This page has no content request.") return "This page request could not be found.";
  if (detail === "The architecture page could not be read.") return "This page could not be read from the website architecture.";
  if (detail === "This page already has a request in flight.") return "This page already has a request in progress.";
  if (detail === "Instructions are longer than the brief allows.") return "Keep instructions to 2,000 characters or fewer.";
  if (detail === "url is on another site.") return "This URL does not belong to the business website.";
  if (detail === "The business has no site.") return "Add a website to the business profile before optimizing pages.";
  if (detail === "At most 100 urls.") return "Too many URLs requested at once.";
  return fallback;
}

export function useWebsiteArchitectureContent(businessId: string) {
  const { execute } = useApi<unknown>({ platform: "python" });
  const queryClient = useQueryClient();

  const artifactOptions = (pageId: string, expectArtifact = false) => {
    const queryKey = architectureContentKey(businessId, pageId);
    return queryOptions({
      queryKey,
      queryFn: async ({ signal }): Promise<ArchitectureContentArtifact | null> => {
        try {
          const result = await execute(endpoint(businessId, { pageId }), {
            method: "GET", baseURL: websiteArchitectureApiBase, signal,
          });
          return validateArtifact(result as ArchitectureContentArtifact, pageId);
        } catch (error) {
          const cached = queryClient.getQueryData<ArchitectureContentArtifact | null>(queryKey);
          // A start can be acknowledged before its artifact is readable.
          if (isAxiosError(error) && error.response?.status === 404 &&
            error.response.data?.detail === "File not found" &&
            !expectArtifact && cached?.request_status !== "processing") {
            return null;
          }
          throw error;
        }
      },
      retry: (count, error) => {
        if (!isAxiosError(error) || count >= 2) return false;
        const status = error.response?.status;
        return !status || status >= 500 || status === 408 || status === 429 ||
          (status === 404 && error.response?.data?.detail === "File not found");
      },
      retryDelay: RETRY_DELAY_MS,
      refetchIntervalInBackground: false,
      refetchInterval: ({ state }) => state.status !== "error" && isArchitectureContentRunning(state.data)
        ? POLL_INTERVAL_MS
        : false,
      refetchOnMount: true,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      staleTime: 0,
    });
  };

  const post = async (data: {
    mode: ArchitectureContentMode;
    request: string;
    instructions?: string;
  } | {
    mode: ArchitectureContentMode;
    instructions?: string;
  } | { answers: string[] }, target?: { pageId?: string; url?: string }) => {
    const result = await execute(endpoint(businessId, target), {
      method: "POST",
      baseURL: websiteArchitectureApiBase,
      data,
    }) as ArchitectureContentPostResponse;
    if (!isArchitecturePageId(result?.page_id) || (target?.pageId !== undefined && result.page_id !== target.pageId)) {
      throw new Error("Infer returned an invalid page ID.");
    }
    return validateArtifact(result.artifact, result.page_id);
  };

  const start = ({ pageId, instructions, mode = "auto" }: {
    pageId: string;
    instructions: string;
    mode?: ArchitectureContentMode;
  }) => post({ mode, instructions: instructions.trim() || undefined }, { pageId });

  const startByUrl = async ({ url, instructions, mode = "auto" }: {
    url: string;
    instructions: string;
    mode?: ArchitectureContentMode;
  }) => {
    const artifact = await post(
      { mode, instructions: instructions.trim() || undefined },
      { url: url.trim() },
    );
    await queryClient.cancelQueries({ queryKey: architectureContentKey(businessId, artifact.page_id), exact: true });
    queryClient.setQueryData(architectureContentKey(businessId, artifact.page_id), artifact);
    return artifact;
  };

  const startAdHoc = async ({ request, mode, instructions }: {
    request: string;
    mode: ArchitectureContentMode;
    instructions: string;
  }) => {
    const artifact = await post({ request: request.trim(), mode, instructions: instructions.trim() || undefined });
    queryClient.setQueryData(architectureContentKey(businessId, artifact.page_id), artifact);
    return artifact;
  };

  const submitAnswers = async (pageId: string, answers: string[]) => {
    const queryKey = architectureContentKey(businessId, pageId);
    await queryClient.cancelQueries({ queryKey, exact: true });
    const artifact = await post({ answers }, { pageId });
    queryClient.setQueryData(queryKey, artifact);
  };

  const fetchTags = useCallback(
    async (urls: readonly string[], signal?: AbortSignal): Promise<ArchitectureContentTag[]> => {
      const batch = urls.slice(0, ARCHITECTURE_TAGS_BATCH_LIMIT);
      if (!batch.length) return [];
      const result = await execute(tagsEndpoint(businessId), {
        method: "POST",
        baseURL: websiteArchitectureApiBase,
        data: { urls: batch },
        signal,
      });
      return Array.isArray(result) ? (result as ArchitectureContentTag[]) : [];
    },
    [businessId, execute],
  );

  return { artifactOptions, start, startByUrl, startAdHoc, submitAnswers, fetchTags };
}

/** Edit and restore routes return plain-language `detail` strings (409 conflicts, 404s) meant for the owner. */
export function architectureEditError(error: unknown, fallback: string) {
  if (!isAxiosError(error)) return error instanceof Error && error.message ? error.message : fallback;
  const detail: unknown = error.response?.data?.detail;
  return typeof detail === "string" && detail.trim() ? detail : fallback;
}

/** Restore and image edits answer with the version they stored, or the current one when nothing changed. */
export interface ArchitectureEditResult {
  version: PageVersion;
  created: boolean;
}

/** Copies `version` forward as the page's next version. */
export function useRestoreArchitectureVersion(businessId: string, pageId: string) {
  const { execute } = useApi<unknown>({ platform: "python" });
  const queryClient = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async (version: number) => {
      const params = new URLSearchParams({ business_id: businessId, page_id: pageId });
      return await execute(`/content/website-architecture/versions/${version}/restore?${params}`, {
        method: "POST",
        baseURL: websiteArchitectureApiBase,
      }) as ArchitectureEditResult;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: architectureContentKey(businessId, pageId), exact: true }),
  });
}

export interface ArchitectureImageEditOp {
  op: "image";
  instance_id: string;
  /** Dotted from the section, e.g. `fields.items.0.image_ref`. */
  path: string;
  url: string;
  alt?: string;
}

export interface ArchitectureImageRemovalEditOp {
  op: "image_removal";
  instance_id: string;
  /** Dotted from the section, e.g. `fields.image_ref`. */
  path: string;
}

export interface ArchitectureMetaEditOp {
  op: "meta";
  title_tag?: string;
  meta_description?: string;
}

export type ArchitecturePageEditOp =
  | ArchitectureImageEditOp
  | ArchitectureImageRemovalEditOp
  | ArchitectureMetaEditOp;

export interface ArchitecturePageEditsRequest {
  page_version: number;
  initiated_at: string;
  edits: ArchitecturePageEditOp[];
}

/** The `edits[{n}]` entry a 400 names, so the caller can show the error beside that edit. */
export function architectureEditErrorIndex(error: unknown): number | null {
  if (!isAxiosError(error) || error.response?.status !== 400) return null;
  const detail: unknown = error.response.data?.detail;
  const match = typeof detail === "string" ? /^edits\[(\d+)\]/.exec(detail) : null;
  return match ? Number(match[1]) : null;
}

export function isArchitectureEditConflict(error: unknown) {
  return isAxiosError(error) && error.response?.status === 409;
}

/** Applies image sets, image removals, and/or SEO meta edits in one call; the server stores them as one version. */
export function useSaveArchitectureEdits(businessId: string, pageId: string) {
  const { execute } = useApi<unknown>({ platform: "python" });
  const queryClient = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async (body: ArchitecturePageEditsRequest) => {
      const params = new URLSearchParams({ business_id: businessId, page_id: pageId });
      return await execute(`/content/website-architecture/edits?${params}`, {
        method: "POST",
        baseURL: websiteArchitectureApiBase,
        data: body,
      }) as ArchitectureEditResult;
    },
    onSuccess: (result, variables) => {
      const queryKey = architectureContentKey(businessId, pageId);
      queryClient.setQueryData<ArchitectureContentArtifact | null>(queryKey, (previous) => {
        if (!previous) return previous;
        let nextMeta = previous.assembly?.meta;
        for (const edit of variables.edits) {
          if (edit.op === "meta") {
            nextMeta = {
              ...nextMeta,
              ...(edit.title_tag !== undefined ? { title_tag: edit.title_tag } : {}),
              ...(edit.meta_description !== undefined ? { meta_description: edit.meta_description } : {}),
            };
          }
        }
        return {
          ...previous,
          page_version: result.version.version,
          assembly: previous.assembly
            ? { ...previous.assembly, meta: nextMeta }
            : previous.assembly,
        };
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: architectureContentKey(businessId, pageId), exact: true }),
  });
}

export function useWebsiteArchitectureTags(
  businessId: string,
  urls: readonly string[],
  { enabled = true }: { enabled?: boolean } = {},
) {
  const { fetchTags } = useWebsiteArchitectureContent(businessId);
  const normalizedUrls = useMemo(
    () => [...new Set(urls.filter((url) => url.trim().length > 0))].slice(0, ARCHITECTURE_TAGS_BATCH_LIMIT),
    [urls],
  );

  return useQuery<ArchitectureContentTag[]>({
    queryKey: architectureTagsKey(businessId, normalizedUrls),
    queryFn: ({ signal }) => fetchTags(normalizedUrls, signal),
    enabled: Boolean(businessId) && normalizedUrls.length > 0 && enabled,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    retry: (count, error) => !isAxiosError(error) || !error.response || error.response.status >= 500
      ? count < 1 : false,
  });
}
