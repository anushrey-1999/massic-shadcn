"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ListFilter, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getFormSubmissionsError, useFormSubmissions } from "@/hooks/use-form-submissions";
import { fetchWebsiteElements, websiteElementsKey } from "@/hooks/use-website-elements";
import { cn } from "@/lib/utils";
import { SubmissionDetail } from "./submission-detail";
import { formName } from "./submission-display";
import { SubmissionsTable } from "./submissions-table";

const ALL_FORMS = "__all";
const OTHER_FORM = "__other";
const FORM_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function FormSubmissionsTab({
  businessId,
  onOpenSettings,
}: {
  businessId: string;
  onOpenSettings: () => void;
}) {
  const [filter, setFilter] = useState<string | null>(null);
  const [historicalForms, setHistoricalForms] = useState<string[]>([]);
  const [showSlugInput, setShowSlugInput] = useState(false);
  const [slugInput, setSlugInput] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const returnFocus = useRef<HTMLButtonElement>(null);
  const query = useFormSubmissions(businessId, filter);
  const error = query.error ? getFormSubmissionsError(query.error) : null;
  const disconnected = error?.code === "sanity_not_connected";
  const websiteElements = useQuery({
    queryKey: websiteElementsKey(businessId),
    queryFn: () => fetchWebsiteElements(businessId),
    enabled: query.isSuccess,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });
  const items = useMemo(() => {
    if (error?.hideResults) return [];
    return [...new Map(query.data?.pages.flatMap(page => page.items.map(item => [item.id, item] as const))).values()];
  }, [error?.hideResults, query.data]);

  useEffect(() => {
    const slugs = items.flatMap(item => item.formSlug ? [item.formSlug] : []);
    setHistoricalForms(previous => {
      const next = new Set([...previous, ...slugs]);
      return next.size === previous.length ? previous : [...next];
    });
  }, [items]);

  const forms = [...new Set([
    ...(websiteElements.data ?? []).filter(element => element.type === "form").map(element => element.name),
    ...historicalForms,
    ...(filter ? [filter] : []),
  ])].filter(slug => FORM_SLUG.test(slug)).sort((a, b) => a.localeCompare(b));
  const selected = items.find(item => item.id === selectedId) ?? null;
  const slug = slugInput.trim().toLowerCase();

  function applySlug(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!FORM_SLUG.test(slug)) return;
    setFilter(slug);
    setShowSlugInput(false);
  }

  return (
    <section aria-label="Website form submissions" className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-hidden rounded-lg bg-background p-4">
      <div role="toolbar" aria-label="Submission filters" className="flex shrink-0 flex-wrap items-center gap-2">
        <Select
          value={showSlugInput ? OTHER_FORM : filter ?? ALL_FORMS}
          disabled={disconnected}
          onValueChange={value => {
            setShowSlugInput(value === OTHER_FORM);
            if (value !== OTHER_FORM) setFilter(value === ALL_FORMS ? null : value);
          }}
        >
          <SelectTrigger aria-label="Filter by form" className="h-9 w-48 max-w-full">
            <span className="flex min-w-0 items-center gap-2">
              <ListFilter aria-hidden className="size-4 shrink-0 text-general-muted-foreground" />
              <SelectValue />
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_FORMS}>All forms</SelectItem>
            {forms.map(name => <SelectItem key={name} value={name}>{formName(name)}</SelectItem>)}
            <SelectItem value={OTHER_FORM}>Enter form slug…</SelectItem>
          </SelectContent>
        </Select>
        {showSlugInput && !disconnected && (
          <form onSubmit={applySlug} className="flex max-w-full gap-2">
            <Input
              aria-label="Form slug"
              placeholder="e.g. roof-assessment"
              maxLength={255}
              value={slugInput}
              onChange={event => setSlugInput(event.target.value)}
              className="h-9 min-w-0"
            />
            <Button type="submit" variant="outline" disabled={!FORM_SLUG.test(slug) || (slug === filter && query.isFetching)}>
              Apply
            </Button>
          </form>
        )}
        {filter && (
          <Button variant="ghost" size="sm" onClick={() => { setShowSlugInput(false); setFilter(null); }}>
            Clear filter
          </Button>
        )}
        <Button
          variant="outline"
          onClick={() => void query.refresh()}
          disabled={query.isFetching}
          className="ml-auto"
        >
          <RefreshCw className={cn("size-4", query.isFetching && !query.isFetchingNextPage && "motion-safe:animate-spin")} />
          Refresh
        </Button>
      </div>

      {disconnected ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-general-border p-6 text-center text-sm">
          <p className="text-general-muted-foreground">Connect Sanity to view your website form submissions.</p>
          <Button variant="outline" onClick={onOpenSettings}>Open Web settings</Button>
        </div>
      ) : error && (
        <p role="alert" className="flex shrink-0 items-center gap-2 rounded-md border border-general-border bg-foreground-light p-3 text-sm">
          <AlertCircle aria-hidden className="size-4 shrink-0 text-destructive" />
          {error.message}
        </p>
      )}
      {(query.isPending || !error || items.length > 0) && (
        <SubmissionsTable
          items={items}
          loading={query.isPending}
          emptyMessage={filter ? "No submissions for this form." : "No submissions yet."}
          selectedId={selectedId}
          onSelect={setSelectedId}
          returnFocus={returnFocus}
        />
      )}
      {items.length > 0 && (
        <div className="flex min-h-9 shrink-0 items-center justify-between gap-2 text-sm text-general-muted-foreground">
          <p aria-live="polite">{query.hasNextPage ? `${items.length} loaded` : `${items.length} ${items.length === 1 ? "submission" : "submissions"}`}</p>
          {query.hasNextPage && (
            <Button variant="outline" disabled={query.isFetching} onClick={() => void query.loadMore()}>
              {query.isFetchingNextPage ? "Loading…" : "Load more"}
            </Button>
          )}
        </div>
      )}
      <SubmissionDetail submission={selected} onClose={() => setSelectedId(null)} returnFocus={returnFocus} />
    </section>
  );
}
