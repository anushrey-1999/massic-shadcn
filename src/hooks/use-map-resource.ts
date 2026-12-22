"use client";

import { useRef } from "react";
import { hashKey, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import { api } from "@/hooks/use-api";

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
type PageWidgets = {
  defaultLocationId: string | null;
  version: string;
  fingerprint: string;
  sections: MapSection[];
  widgets: Record<string, { location_map: MapSnapshot }>;
  staleOverrides: string[];
  locations: Location[];
  approvalCandidates: Location[];
  permissions: { canEdit: boolean; canApprove: boolean };
};
type Response = { data: PageWidgets };
type Change =
  | { action: "default"; locationId: string | null }
  | { action: "refresh" }
  | { action: "approval"; locationId: string; approved: boolean }
  | { action: "select"; sectionId: string; locationId: string }
  | { action: "reset"; sectionId: string };

async function update(endpoint: string, version: string, change: Change) {
  if (change.action === "default")
    return api.put<Response>(`${endpoint}/default`, "node", { version, locationId: change.locationId });
  if (change.action === "refresh") return api.post<Response>(`${endpoint}/refresh-locations`, "node", {});
  if (change.action === "approval") {
    return api.put<Response>(`${endpoint}/location-approval/${encodeURIComponent(change.locationId)}`, "node", {
      version,
      approved: change.approved,
      scope: "business",
    });
  }
  const url = `${endpoint}/location_map/${encodeURIComponent(change.sectionId)}`;
  return change.action === "reset"
    ? api.delete<Response>(url, "node", { data: { version } })
    : api.put<Response>(url, "node", { version, locationId: change.locationId });
}

export function useMapResource(
  businessId: string,
  page?: { id: string; enabled: boolean; revision: readonly unknown[] },
) {
  const client = useQueryClient();
  const lock = useRef(false);
  const base = `/business/${encodeURIComponent(businessId)}`;
  const endpoint = page ? `${base}/pages/${encodeURIComponent(page.id)}/widgets` : `${base}/map-settings`;
  const scope = page ? ["page-widgets", businessId, page.id] : ["page-widgets", businessId, null];
  const key = [...scope, ...(page?.revision ?? [])];
  const query = useQuery({
    queryKey: key,
    enabled: page?.enabled ?? true,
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
      const businessWide = !page;
      if (businessWide) void client.invalidateQueries({ queryKey: ["businessProfiles"] });
      void client.invalidateQueries({
        queryKey: businessWide ? ["page-widgets", businessId] : scope,
        predicate: (q) => q.queryHash !== hashKey(queryKey),
      });
      toast.success(
        change.action === "default"
          ? change.locationId
            ? "Default location saved."
            : "Default location cleared."
          : change.action === "refresh"
            ? "Linked locations refreshed."
            : change.action === "approval"
              ? "Business location approval updated."
              : change.action === "reset"
                ? "Map reset to automatic."
                : "Map location saved.",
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
