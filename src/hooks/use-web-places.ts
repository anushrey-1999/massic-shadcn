"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/hooks/use-api";
import type { WebPlaceSuggestion } from "@/types/web-content-library";

export function useWebPlaces(businessId: string, search: string) {
  const query = search.trim();
  return useQuery({
    queryKey: ["web-places", businessId, query],
    enabled: Boolean(businessId) && query.length >= 2,
    queryFn: async ({ signal }) => {
      const { data } = await api.get<{ data: WebPlaceSuggestion[] }>(
        `/business/${encodeURIComponent(businessId)}/web-content-library/places`,
        "node",
        { params: { q: query }, signal },
      );
      return data;
    },
    retry: false,
    refetchOnWindowFocus: false,
    gcTime: 0,
  });
}
