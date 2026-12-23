"use client";

import { useRef } from "react";
import { hashKey, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import { api } from "@/hooks/use-api";
import type { WebForm } from "@/types/web-content-library";

export type MapSnapshot = { address: string; name?: string; googlePlaceId?: string };
type Location = MapSnapshot & { locationId: string };
export type MapSection = {
  sectionId: string;
  registryId: string;
  status: "automatic" | "override" | "stale" | "selection_required" | "approval_required" | "omitted";
  fallback?: { skip: boolean; hideAddress: boolean; hiddenRows: Record<string, number[]> };
  locationId: string | null;
  generatedAddress: string | null;
  hasOverride: boolean;
  conflict: boolean;
};
type ResolvedCTA = { text: string; url: string };
export type SectionWidgets = {
  location_map?: MapSnapshot;
  managedMap?: boolean;
  form?: Pick<WebForm, "id" | "buttonText" | "thankYouMessage" | "fields">;
  ctaFields?: Record<string, ResolvedCTA | ResolvedCTA[] | null>;
};
type PageWidgets = {
  defaultLocationId: string | null;
  version: string;
  fingerprint: string;
  sections: MapSection[];
  widgets: Record<string, SectionWidgets>;
  issues?: { sectionId: string; kind: "form" | "cta"; id: string }[];
  staleOverrides: string[];
  locations: Location[];
  permissions: { canEdit: boolean; canApprove: boolean };
};
type Response = { data: PageWidgets };
type Change =
  | { action: "select"; sectionId: string; locationId: string }
  | { action: "reset"; sectionId: string };

async function update(endpoint: string, version: string, change: Change) {
  const url = `${endpoint}/location_map/${encodeURIComponent(change.sectionId)}`;
  return change.action === "reset"
    ? api.delete<Response>(url, "node", { data: { version } })
    : api.put<Response>(url, "node", { version, locationId: change.locationId });
}

export function useMapResource(
  businessId: string,
  page: { id: string; enabled: boolean; revision: readonly unknown[] },
) {
  const client = useQueryClient();
  const lock = useRef(false);
  const base = `/business/${encodeURIComponent(businessId)}`;
  const endpoint = `${base}/pages/${encodeURIComponent(page.id)}/widgets`;
  const scope = ["page-widgets", businessId, page.id];
  const key = [...scope, ...page.revision];
  const query = useQuery({
    queryKey: key,
    enabled: page.enabled,
    queryFn: async ({ signal }) => (await api.get<Response>(endpoint, "node", { signal })).data,
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const save = useMutation({
    retry: false,
    mutationFn: async ({ change, version, queryKey }: { change: Change; version: string; queryKey: typeof key }) => {
      await client.cancelQueries({ queryKey, exact: true });
      return update(endpoint, version, change);
    },
    onSuccess: async ({ data }, { change, queryKey }) => {
      await client.cancelQueries({ queryKey, exact: true });
      client.setQueryData(queryKey, data);
      void client.invalidateQueries({
        queryKey: scope,
        predicate: (q) => q.queryHash !== hashKey(queryKey),
      });
      toast.success(
        change.action === "reset" ? "Map reset to automatic." : "Map location saved.",
      );
    },
    onError: (error) => {
      toast.error(
        isAxiosError(error) && typeof error.response?.data?.message === "string"
          ? error.response.data.message
          : "Couldn’t update locations. Check the selection and try again.",
      );
      // A timeout can also mean the write succeeded. Re-read before allowing another write.
      return client.invalidateQueries({ queryKey: ["page-widgets", businessId] });
    },
    onSettled: () => {
      lock.current = false;
    },
  });

  const busy = query.isPending || query.isFetching || save.isPending;
  const submit = (change: Change, onSuccess?: () => void) => {
    if (busy || lock.current || query.isError || !query.data) return;
    lock.current = true;
    save.mutate({ change, version: query.data.version, queryKey: key }, { onSuccess });
  };
  return {
    query,
    busy,
    saving: save.isPending,
    submit,
    reload: () => {
      if (!busy && !lock.current) void query.refetch();
    },
  };
}
