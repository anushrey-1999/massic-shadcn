"use client";

import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
const timeFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true });

export function formName(slug: string | null) {
  if (!slug) return "Unknown form";
  const name = slug.replace(/[-_]+/g, " ");
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export function SubmissionTime({ submittedAt, stacked = false }: { submittedAt: string; stacked?: boolean }) {
  const time = new Date(submittedAt);
  if (Number.isNaN(time.getTime())) return <span aria-label="No submission time">—</span>;
  return (
    <time dateTime={submittedAt} className={stacked ? "flex flex-col gap-0.5" : "inline-flex flex-wrap items-baseline gap-x-1.5"}>
      <span>{dateFormat.format(time)}</span>
      {!stacked && <span aria-hidden>·</span>}
      <span className="text-xs text-general-muted-foreground">{timeFormat.format(time)}</span>
    </time>
  );
}

export function SubmissionStatus({ status }: { status: string | null }) {
  if (!status) return <span aria-label="No status" className="text-general-muted-foreground">—</span>;
  return (
    <Badge variant={status === "spam" ? "outline" : "secondary"} className="max-w-full rounded-sm font-medium capitalize">
      <span className="truncate">{status.replace(/[-_]+/g, " ")}</span>
    </Badge>
  );
}

export function SubmissionPage({ pageUrl, detailed = false }: { pageUrl: string | null; detailed?: boolean }) {
  const page = pageUrl && URL.canParse(pageUrl) ? new URL(pageUrl) : null;
  if (!page || !["https:", "http:"].includes(page.protocol)) {
    return detailed ? <span className="text-general-muted-foreground">Not captured</span> : <span aria-label="No source page">—</span>;
  }
  const path = page.pathname === "/" ? "Homepage" : page.pathname;
  return (
    <a
      href={page.href}
      target="_blank"
      rel="noopener noreferrer"
      title={page.href}
      onClick={event => event.stopPropagation()}
      className="inline-flex max-w-full items-center gap-1.5 rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
    >
      <span className={detailed ? "min-w-0 break-all" : "min-w-0 truncate"}>
        {detailed ? `${page.host}${page.pathname === "/" ? "" : page.pathname}` : path}
      </span>
      <ExternalLink aria-hidden className="size-3 shrink-0 text-general-muted-foreground" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}
