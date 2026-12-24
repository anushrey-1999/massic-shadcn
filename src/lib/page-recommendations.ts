import type { ApprovalStatus, RecommendationStatus } from "@/hooks/use-page-recommendations";

export const REASON_LABELS: Record<string, string> = {
  T1: "Low conversion",
  T2: "Low click-through rate",
  T3: "Striking distance",
  T4: "Declining traffic",
  CONSOLIDATE_PAIR: "Merge duplicate pages",
};

export const STATUS_LABELS: Record<RecommendationStatus, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  CLOSED_NO_CHANGE: "Closed, no change",
  CLOSED_NOT_QUALIFIED: "Closed, no longer qualifies",
  DECLINED: "Declined",
};

export const APPROVAL_LABELS: Record<ApprovalStatus, string> = {
  NOT_REQUIRED: "No approval needed",
  PENDING: "Awaiting approval",
  APPROVED: "Approved",
  DECLINED: "Declined",
};

/** "2 pages merge into this page" */
export const mergeSummary = (count: number): string =>
  `${count} ${count === 1 ? "page merges" : "pages merge"} into this page`;

/** What each tier means, in one line. */
export const TIER_MEANING: Record<string, string> = {
  T1: "Lots of visits, few conversions",
  T2: "Seen a lot in Google, rarely clicked",
  T3: "Ranks in positions 4–20",
  T4: "Search traffic is dropping",
  CONSOLIDATE_PAIR: "Several pages cover the same subject",
};

/** Plain words for the most common reasons a page was skipped or not flagged. */
const PLAIN_REASONS: Record<string, string> = {
  TOO_NEW: "Too new to judge",
  AGE_UNKNOWN: "Age unknown",
  RECENTLY_PUBLISHED: "Recently published",
  WORK_IN_PROGRESS: "Writer is working on it",
  UNCHECKED: "Not checked yet",
  PAGE_GONE: "Page no longer exists",
  REDIRECTED: "Redirects elsewhere",
  NOT_HTML: "Not a web page",
  ACCESS_BLOCKED: "Site blocked our checker",
  PAGE_UNREACHABLE: "Could not reach the page",
  HTTP_NOT_OK: "Page returned an error",
  HEAD_SIGNALS_PENDING: "Noindex and canonical not read yet",
  HEAD_INCOMPLETE: "Noindex and canonical could not be read",
  NOINDEX: "Hidden from Google (noindex)",
  CANONICAL_ELSEWHERE: "Points Google to another page",
  NO_GSC_IMPRESSIONS: "No Google impressions",
  GSC_COVERAGE_INCOMPLETE: "Search Console data incomplete",
  IDENTITY_UNKNOWN: "Not matched to a business offering",
  JOB_NOT_FOUND: "No business profile to match pages against",
  CONVERSION_NOT_EXPECTED: "Not a page meant to convert",
  PAGE_TYPE_PENDING: "Page type not known yet",
  CONVERSION_TRACKING_ABSENT: "No conversion tracking",
  EXPOSURE_NOT_HIGH: "Not enough Google impressions",
  STRIKING_EXPOSURE_NOT_MEANINGFUL: "Too few searches at positions 4–20",
  NOT_MAINLY_STRIKING_DISTANCE: "Mostly ranks elsewhere, not 4–20",
  NO_DECLINE: "Traffic is not dropping",
  AWAITING_SECOND_MONTH: "Needs a second month to confirm",
  QUERY_DATA_MISSING: "No search query data",
  NO_CANDIDATE_PAIR: "No candidate pair found",
  SURVIVOR: "This page would be kept in a merge",
  SUPERSEDED_BY_OPTIMIZE: "Optimize took priority over this pair",
  CONFLICT: "Other work on one of these pages comes first",
  NOT_MATCHED_TO_SURVIVOR: "Similar to a page being merged, but not to the page that stays",
  PROTECTED_PAGE_TYPE: "A page type we never merge",
  IMPRESSIONS_LOW: "Too few Google impressions to compare",
  SHARED_QUERIES_LOW: "Too few shared searches",
  IMPRESSION_OVERLAP_LOW: "Too few impressions come from shared searches",
  IDENTITY_AMBIGUOUS: "Covers more than one offering or location",
  IDENTITY_CONFLICT: "The pages have a different offering, location or type",
  TITLE_MISSING: "A page has no title to compare",
  GENERIC_TITLE: "The title is used on many pages",
  LISTING_PAGE: "A tag, category or archive page",
  CASE_PAGE: "A case result or news story",
  DIFFERENT_DETAILS: "The pages name different numbers, years or states",
  DIFFERENT_SUBJECT: "The pages cover different subjects",
  TEXT_NOT_SIMILAR: "Titles and descriptions are not alike",
  COVERAGE_LOW: "Google names too few of the searches to compare the pages",
  INDEPENDENT_CLICKS: "The weaker page earns clicks from its own searches",
  NON_ORGANIC_SESSIONS: "The weaker page has significant traffic outside organic search",
  EMBEDDINGS_UNAVAILABLE: "Titles could not be compared yet",
  CONSOLIDATE_PAIR: "Pages cover the same subject for the same searches",
};

/** One line on what a skip reason means, for people who don't know the gate codes. */
const SKIP_EXPLANATIONS: Record<string, string> = {
  TOO_NEW:
    "Less than 90 days of history. Age is checked first, so this also holds redirects and broken URLs we only recently found.",
  AGE_UNKNOWN: "We don't know when the page first appeared.",
  RECENTLY_PUBLISHED: "A Massic update went live in the last 90 days; waiting to see its effect.",
  WORK_IN_PROGRESS: "A writer is working on this page right now.",
  UNCHECKED: "Our page checker hasn't visited this URL yet.",
  HEAD_SIGNALS_PENDING: "Will be read on the page's next check.",
  HEAD_INCOMPLETE: "The page's HTML couldn't be read fully.",
  REDIRECTED: "The URL sends visitors to another page, so there is nothing here to improve.",
  PAGE_GONE: "The URL returns an error, almost always 404.",
  NOT_HTML: "A feed, PDF, image or other file, not a web page.",
  ACCESS_BLOCKED: "The site answered 401 or 403 to our checker.",
  PAGE_UNREACHABLE: "The request timed out or the server failed.",
  HTTP_NOT_OK: "The page returned an unexpected status.",
  NOINDEX: "The page tells Google not to index it.",
  CANONICAL_ELSEWHERE: "The page's canonical tag names a different URL as the main version.",
  NO_GSC_IMPRESSIONS: "Live and indexable, but Google showed it 0 times in the last 90 days.",
  GSC_COVERAGE_INCOMPLETE: "Search Console data doesn't cover the full 90 days yet.",
  PAGE_TYPE_PENDING: "Will be set soon by the page classifier.",
};

export function skipExplanation(code: string): string {
  return SKIP_EXPLANATIONS[code] ?? SKIP_EXPLANATIONS[code.split(":")[0]] ?? "";
}

export function plainReason(code: string): string {
  const [reason, ...details] = code.split(":");
  const label = Object.hasOwn(PLAIN_REASONS, reason) ? PLAIN_REASONS[reason] : humanizeCode(reason);
  return [label, ...details].join(" · ");
}

type Evidence = { [key: string]: unknown };

const num = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const obj = (value: unknown): Evidence => (value && typeof value === "object" && !Array.isArray(value) ? (value as Evidence) : {});
export const pct = (value: unknown, digits = 1): string => {
  const n = num(value);
  return n == null ? "—" : `${(n * 100).toLocaleString(undefined, { maximumFractionDigits: digits })}%`;
};
const whole = (value: unknown): string => {
  const n = num(value);
  return n == null ? "—" : n.toLocaleString();
};

/** One sentence on why a page matched a tier, from that tier's stored numbers. */
export function tierWhy(tier: string, evidence: unknown): string {
  const e = obj(evidence);
  switch (tier) {
    case "T1": {
      const current = obj(obj(e.windows).current90);
      return `Converts ${pct(current.rate)} of ${whole(current.sessions)} landing sessions, against ${pct(obj(e.comparator).value)} for similar pages.`;
    }
    case "T2": {
      const group = obj(Array.isArray(e.groups) ? e.groups[0] : null);
      return `${whole(group.impressions)} impressions at positions ${group.band ?? "—"}, but only ${pct(group.ctr, 2)} click, against ${pct(group.comparator, 2)} expected.`;
    }
    case "T3":
      return `${pct(e.strikingShare, 0)} of its Google impressions are for searches where it ranks around position ${num(e.position)?.toFixed(1) ?? "—"}.`;
    case "T4": {
      const clicks = obj(e.clicks);
      return `Clicks went from ${whole(clicks.prior)} to ${whole(clicks.current)} (${pct(clicks.change, 0)}) over the last 90 days; the site overall changed ${pct(obj(e.sitewide).clicks, 0)}.`;
    }
    default:
      return TIER_MEANING[tier] ?? "";
  }
}

/** "TOO_NEW" → "Too new"; codes without a label stay readable. */
export function humanizeCode(code: string): string {
  const words = code.replace(/[_.-]+/g, " ").trim().toLowerCase();
  return words ? words[0].toUpperCase() + words.slice(1) : code;
}

/** A file name safe on every OS, e.g. `page-recommendation-products-earrings.json`. */
export function jsonFileName(...parts: (string | null | undefined)[]): string {
  const slug = parts
    .filter(Boolean)
    .join("-")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
  return `${slug || "data"}.json`;
}

export function downloadJson(data: unknown, fileName: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
