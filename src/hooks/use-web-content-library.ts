"use client";

import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import { api } from "@/hooks/use-api";
import type {
  WebContentLibrary, WebElementDrafts, WebElementKind, WebPlaceSuggestion,
} from "@/types/web-content-library";

type Envelope<T> = { data: T };
type Save = {
  [K in WebElementKind]: { kind: K; id?: string; draft: WebElementDrafts[K] };
}[WebElementKind];
type Change = Save | { kind: WebElementKind; id: string; remove: true };
type SavedEntry = WebContentLibrary[WebElementKind][number];
export type LibraryError = { field?: string; message: string };

const endpoint = (id: string) => `/business/${encodeURIComponent(id)}/web-content-library`;
const libraryKey = (id: string) => ["web-content-library", id] as const;
const labels = { forms: "Form", maps: "Map", ctas: "CTA" } as const;

export function getLibraryError(error: unknown): LibraryError {
  if (!isAxiosError<{ data?: { field?: string; code?: string }; message?: string }>(error)) {
    return { message: "Something went wrong. Try again." };
  }
  const body = error.response?.data;
  const { field, code } = body?.data ?? {};
  const status = error.response?.status;
  if (status === 403) return { message: "You don’t have permission to make this change." };
  if (status === 404) return { message: "This item is no longer available. Close the editor and refresh the list." };
  if (status && status < 500 && body?.message) return { field, message: body.message };
  if (code && /duplicate|unique|conflict/i.test(code)) {
    return { field, message: "This value is already in use. Enter a different one." };
  }
  if (field) return { field, message: "Check this value and try again." };
  return { message: "Couldn’t complete the request. Try again." };
}

export function useWebContentLibrary(businessId: string) {
  return useQuery({
    queryKey: libraryKey(businessId),
    enabled: Boolean(businessId),
    queryFn: async ({ signal }) =>
      (await api.get<Envelope<WebContentLibrary>>(endpoint(businessId), "node", { signal })).data,
    retry: false,
  });
}

function upsert<T extends { id: string }>(rows: T[], entry: T) {
  return rows.some(({ id }) => id === entry.id)
    ? rows.map((row) => row.id === entry.id ? entry : row)
    : [...rows, entry];
}

export function useWebElementMutation(businessId: string) {
  const client = useQueryClient();
  const lock = useRef(false);
  const key = libraryKey(businessId);
  const mutation = useMutation({
    retry: false,
    mutationFn: async (change: Change) => {
      const base = `${endpoint(businessId)}/${change.kind}`;
      const path = change.id ? `${base}/${encodeURIComponent(change.id)}` : base;
      if ("remove" in change) {
        await api.delete(path, "node");
        return null;
      }
      const response = change.id
        ? await api.put<Envelope<SavedEntry>>(path, "node", change.draft)
        : await api.post<Envelope<SavedEntry>>(path, "node", change.draft);
      return response.data;
    },
    onSuccess: async (entry, change) => {
      await client.cancelQueries({ queryKey: key, exact: true });
      client.setQueryData<WebContentLibrary>(key, (previous) => {
        if (!previous) return previous;
        if (!entry && "remove" in change) {
          return { ...previous, [change.kind]: previous[change.kind].filter(({ id }) => id !== change.id) };
        }
        if (!entry) return previous;
        if ("fields" in entry) return { ...previous, forms: upsert(previous.forms, entry) };
        if ("isDefault" in entry) {
          const maps = upsert(previous.maps, entry);
          return { ...previous, maps: entry.isDefault ? maps.map((map) =>
            map.id !== entry.id && map.isDefault ? { ...map, isDefault: false } : map) : maps };
        }
        return { ...previous, ctas: upsert(previous.ctas, entry) };
      });
      toast.success(`${labels[change.kind]} ${"remove" in change ? "deleted" : "saved"}.`);
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: key });
      void client.invalidateQueries({ queryKey: ["page-widgets", businessId] });
    },
  });

  return {
    pending: mutation.isPending,
    error: mutation.isError ? getLibraryError(mutation.error) : undefined,
    clearError: mutation.reset,
    submit: async (change: Change) => {
      if (lock.current) return false;
      lock.current = true;
      try {
        await mutation.mutateAsync(change);
        return true;
      } catch {
        return false;
      } finally {
        lock.current = false;
      }
    },
  };
}

export function useWebPlaces(businessId: string, search: string) {
  const query = search.trim();
  return useQuery({
    queryKey: [...libraryKey(businessId), "places", query],
    enabled: Boolean(businessId) && query.length >= 2,
    queryFn: async ({ signal }) => {
      const { data } = await api.get<Envelope<WebPlaceSuggestion[]>>(
        `${endpoint(businessId)}/places`,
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
