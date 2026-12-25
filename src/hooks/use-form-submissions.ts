"use client";

import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { api } from "@/hooks/use-api";

export type FormSubmission = {
  id: string;
  formSlug: string | null;
  pageUrl: string | null;
  submittedAt: string;
  status: string | null;
  answers: { fieldId: string; label: string; value: string | boolean | string[] }[];
};

type SubmissionsPage = {
  items: FormSubmission[];
  nextCursor: string | null;
};

export function getFormSubmissionsError(error: unknown) {
  const response = isAxiosError<{ code?: string; message?: string }>(error) ? error.response : undefined;
  const code = response?.data?.code;
  const status = response?.status;
  const retryAfter = response?.headers["retry-after"];
  const seconds = typeof retryAfter === "string"
    ? (/^\d+$/.test(retryAfter) ? Number(retryAfter) : Math.ceil((Date.parse(retryAfter) - Date.now()) / 1000))
    : NaN;
  const message = response?.data?.message ?? "Could not load form submissions. Try again.";
  return {
    code,
    message: status === 429 && seconds > 0 ? `Sanity is busy. Try again in about ${seconds} seconds.` : message,
    hideResults: status === 401 || status === 403 || status === 404 || status === 409 || status === 422,
  };
}

export function useFormSubmissions(businessId: string, formSlug: string | null) {
  const client = useQueryClient();
  const queryKey = ["form-submissions", businessId, formSlug] as const;
  const query = useInfiniteQuery({
    queryKey,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => {
      const { data } = await api.get<{ success: true; data: SubmissionsPage }>(
        "/cms/sanity/form-submissions",
        "node",
        { signal, params: { businessId, formSlug: formSlug ?? undefined, cursor: pageParam ?? undefined } },
      );
      return data;
    },
    getNextPageParam: page => page.nextCursor ?? undefined,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: false,
    retry: false,
  });

  return {
    ...query,
    refresh: () => {
      if (!client.isFetching({ queryKey, exact: true })) return client.resetQueries({ queryKey, exact: true });
    },
    loadMore: () => {
      if (query.hasNextPage && !client.isFetching({ queryKey, exact: true })) {
        return query.fetchNextPage({ cancelRefetch: false });
      }
    },
  };
}
