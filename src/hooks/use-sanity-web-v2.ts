import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { api } from "@/hooks/use-api";

export type WebV2CheckStatus = "pass" | "warn" | "fail";

export interface WebV2ReadinessCheck {
  id: "connection" | "site" | "catalog" | "dataset" | "schema" | "write" | "studio";
  status: WebV2CheckStatus;
  message: string;
  fix: string | null;
}

export interface WebV2Readiness {
  enabled: boolean;
  ready: boolean;
  checkedAt: string | null;
  siteOrigin: string | null;
  studioUrl: string | null;
  site: {
    protocol: number;
    rendererVersion: string;
    workspace: string;
    profile: string;
    routing: string | null;
  } | null;
  checks: WebV2ReadinessCheck[];
}

type ApiResponse<T> = { success: boolean; data: T };
type Destination = { businessId: string; connectionId: string };

const endpoint = "/cms/sanity/web-v2";

export function webV2ErrorMessage(error: unknown, fallback: string) {
  const message = isAxiosError(error) ? error.response?.data?.message : null;
  return typeof message === "string" ? message : fallback;
}

/** Publishing status of a Sanity connection. The server checks the site and Sanity first when a check is due. */
export function useWebV2Readiness(destination: Destination | null) {
  return useQuery({
    queryKey: ["sanity-web-v2-readiness", destination?.businessId, destination?.connectionId],
    enabled: Boolean(destination),
    queryFn: async ({ signal }) =>
      (await api.get<ApiResponse<WebV2Readiness>>(`${endpoint}/readiness`, "node", { params: destination, signal, timeout: 60_000 })).data,
    staleTime: 30 * 1000,
  });
}
