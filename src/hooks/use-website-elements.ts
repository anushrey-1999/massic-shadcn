"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/hooks/use-api";
import type { WebsiteElement } from "@/types/website-elements";

export const websiteElementsKey = (businessId?: string | null) =>
  ["jobs", "website-elements", businessId] as const;

export async function fetchWebsiteElements(businessId: string): Promise<WebsiteElement[]> {
  const result = await api.get<{ interactive_elements: WebsiteElement[] }>(
    `/jobs/${encodeURIComponent(businessId)}/interactive-elements`,
    "python",
  );
  return result.interactive_elements;
}

export function useWebsiteElements(businessId?: string | null) {
  return useQuery({
    queryKey: websiteElementsKey(businessId),
    queryFn: () => businessId ? fetchWebsiteElements(businessId) : [],
    enabled: Boolean(businessId),
    staleTime: 30_000,
    refetchOnWindowFocus: "always",
  });
}
