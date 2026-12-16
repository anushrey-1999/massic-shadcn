import type {
  WebsiteArchitecturePage,
  WebsiteArchitectureScope,
} from "@/types/website-architecture-types";

export const ARCHITECTURE_QUERY_KEYS = {
  page: "architecturePage",
  perPage: "architecturePerPage",
  search: "architectureSearch",
  sort: "architectureSort",
  filters: "architectureFilters",
  joinOperator: "architectureJoinOperator",
};

export const OPTIMIZE_QUERY_KEYS = {
  page: "optimizePage",
  perPage: "optimizePerPage",
  search: "optimizeSearch",
  sort: "optimizeSort",
};

export function getArchitectureAction(page: WebsiteArchitecturePage) {
  return page.current_url?.trim() ? "Optimize" : "Generate";
}

export function formatArchitectureSlug(raw?: string | null): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;

  let pathname = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      pathname = new URL(trimmed).pathname;
    } catch {
      pathname = trimmed;
    }
  } else {
    pathname = trimmed.split(/[?#]/, 1)[0] ?? trimmed;
  }

  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    decoded = pathname;
  }

  const normalized = decoded.trim();
  if (!normalized) return undefined;
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

export function resolveArchitectureLiveUrl(raw?: string | null, site?: string): string | undefined {
  if (!raw) return undefined;

  try {
    if (/^https?:\/\//i.test(raw)) return new URL(raw).href;
    if (!site) return undefined;

    const base = new URL(/^https?:\/\//i.test(site) ? site : `https://${site}`);
    const url = new URL(raw, base.origin);
    if (url.origin === base.origin && url.protocol === base.protocol) return url.href;
  } catch {
    return undefined;
  }
}

function tableParams(search: Pick<URLSearchParams, "get">) {
  const params = new URLSearchParams();
  for (const key of [...Object.values(ARCHITECTURE_QUERY_KEYS), ...Object.values(OPTIMIZE_QUERY_KEYS)]) {
    const value = search.get(key);
    if (value) params.set(key, value);
  }
  return params;
}

export function architecturePreviewHref(
  businessId: string,
  page: WebsiteArchitecturePage,
  search: Pick<URLSearchParams, "get">,
  inFlight = false,
  v2Scope?: WebsiteArchitectureScope,
) {
  const title = page.title?.trim() || page.name?.trim();
  const slug = formatArchitectureSlug(page.final_url || page.current_url);
  const run = inFlight ? getArchitectureAction(page).toLowerCase() : undefined;
  return architectureRequestHref(businessId, page.page_id, search, { title, slug, run, v2Scope });
}

export function architectureRequestHref(
  businessId: string,
  pageId: string,
  search: Pick<URLSearchParams, "get">,
  { title, slug, run, v2Scope, handoff }: {
    title?: string;
    slug?: string;
    run?: string;
    v2Scope?: WebsiteArchitectureScope;
    handoff?: boolean;
  },
) {
  const params = tableParams(search);
  if (title) params.set("title", title.slice(0, 200));
  const previewSlug = v2Scope === "optimize" ? slug?.trim() : formatArchitectureSlug(slug)?.slice(0, 200);
  if (previewSlug) params.set("slug", previewSlug);
  if (run) params.set("run", run);
  if (v2Scope) {
    params.set("architectureOrigin", "v2");
    params.set("architectureTab", v2Scope);
  }
  if (handoff) {
    params.set("architectureHandoff", "1");
    for (const key of ["architectureOrigin", "architectureTab"]) {
      const value = search.get(key);
      if (value) params.set(key, value);
    }
    if (params.get("architectureOrigin") === "v2" && params.get("architectureTab") === "optimize") {
      const livePath = search.get("slug");
      if (livePath) params.set("slug", livePath);
    }
  }
  const path = `/business/${encodeURIComponent(businessId)}/web/architecture/${encodeURIComponent(pageId)}/view`;
  return params.size ? `${path}?${params}` : path;
}

export function architectureListHref(businessId: string, search: Pick<URLSearchParams, "get">) {
  const params = tableParams(search);
  const origin = search.get("architectureOrigin");
  const v2Tab = search.get("architectureTab");
  if (origin === "v2") {
    params.set("tab", v2Tab === "optimize" ? "optimize" : "new-pages");
    return `/business/${encodeURIComponent(businessId)}/web/v2?${params}`;
  }
  params.set("tab", "web-architecture");
  return `/business/${encodeURIComponent(businessId)}/web?${params}`;
}
