"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { Check, ExternalLink, Loader2, RefreshCw, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import {
  usePageClassification,
  useRecommendationApproval,
  type ApprovalDecision,
  type ClassificationRecord,
  type JsonObject,
  type PageClassificationResult,
  type RecommendationDetail,
} from "@/hooks/use-page-recommendations"
import {
  APPROVAL_LABELS,
  REASON_LABELS,
  STATUS_LABELS,
  TIER_MEANING,
  jsonFileName,
  plainReason,
  skipExplanation,
  tierWhy,
} from "@/lib/page-recommendations"
import { cn } from "@/lib/utils"
import { JsonActions, Pill } from "./RecommendationData"

const TIER_ORDER = ["T1", "T2", "T3", "T4"]
const MAX_QUERIES = 5

export type StepState = "done" | "stopped" | "waiting"

export interface Step {
  title: string
  detail: ReactNode
  state: StepState
}

/** A short vertical timeline: what happened at each step. */
export function StepList({ steps }: { steps: Step[] }) {
  return (
    <ol className="space-y-0">
      {steps.map((step, index) => (
        <li key={step.title} className="relative flex gap-3 pb-4 last:pb-0">
          {index < steps.length - 1 ? (
            <span aria-hidden="true" className="absolute top-5 bottom-0 left-[7px] w-px bg-general-border" />
          ) : null}
          <span
            aria-hidden="true"
            className={cn(
              "relative mt-1 size-[15px] shrink-0 rounded-full border-2 bg-white",
              step.state === "done" && "border-general-foreground bg-general-foreground",
              step.state === "stopped" && "border-amber-500",
              step.state === "waiting" && "border-general-border"
            )}
          />
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-medium text-general-foreground">{step.title}</p>
            <div className="text-sm text-general-muted-foreground">{step.detail}</div>
          </div>
        </li>
      ))}
    </ol>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-medium text-general-muted-foreground">{title}</h3>
      {children}
    </section>
  )
}

/** The page's tiers, main one first. */
function matchedTiers(classification: ClassificationRecord): [string, JsonObject][] {
  const tiers = classification.evidence.tiers
  if (!tiers || typeof tiers !== "object" || Array.isArray(tiers)) return []
  return Object.entries(tiers as Record<string, JsonObject>).sort(
    ([a], [b]) => (a === classification.tier ? -1 : b === classification.tier ? 1 : TIER_ORDER.indexOf(a) - TIER_ORDER.indexOf(b))
  )
}

function consolidateStep(record: ClassificationRecord): Step {
  const title = "Consolidate"
  if (record.classification === "CONSOLIDATE") {
    return { title, detail: `Merge with ${record.relatedPage?.path ?? "another page"}${record.priority ? ` · ${record.priority}` : ""}`, state: "done" }
  }
  const value = record.diagnostics.CONSOLIDATE
  const pair = value && typeof value === "object" && !Array.isArray(value) ? value : null
  const reason = typeof value === "string" ? value : pair?.reason
  if (typeof reason !== "string") return { title, detail: "No pair diagnostics recorded", state: "waiting" }
  const merging = Array.isArray(pair?.relatedPageIds) ? pair.relatedPageIds.length : 0
  const related = merging
    ? ` · ${merging} ${merging === 1 ? "page merges" : "pages merge"} into it`
    : typeof pair?.relatedPageId === "string"
      ? ` · Related page: ${pair.relatedPageId}`
      : ""
  return { title, detail: `${plainReason(reason)}${related}`, state: reason === "SURVIVOR" ? "done" : "stopped" }
}

function journey(data: PageClassificationResult, active: RecommendationDetail | undefined): Step[] {
  const classification = data.classification
  const steps: Step[] = [{ title: "In the sitemap", detail: "Found and tracked", state: "done" }]
  if (!classification) {
    steps.push({ title: "Checks", detail: "Not classified yet", state: "waiting" })
    return steps
  }
  const gate = classification.diagnostics.OPTIMIZE
  if (typeof gate === "string") {
    const why = skipExplanation(gate)
    steps.push({ title: "Optimize", detail: `Skipped: ${plainReason(gate)}.${why ? ` ${why}` : ""}`, state: "stopped" })
  } else if (classification.classification === "OPTIMIZE") {
    const { tier, priority } = classification
    steps.push({
      title: "Optimize",
      detail: [tier, TIER_MEANING[tier ?? ""], priority].filter(Boolean).join(" · "),
      state: "done",
    })
  } else {
    const missed = TIER_ORDER.some((tier) => typeof classification.diagnostics[tier] === "string")
    steps.push({ title: "Optimize", detail: missed ? "No Optimize tier selected" : "No Optimize result recorded", state: missed ? "stopped" : "waiting" })
  }
  steps.push(consolidateStep(classification))
  if (classification.classification === "NONE" && !active) return steps
  steps.push(
    active
      ? {
          title: "Recommendation",
          detail: `${STATUS_LABELS[active.status]}${active.approvalStatus === "PENDING" ? ` · ${APPROVAL_LABELS.PENDING.toLowerCase()}` : ""}`,
          state: "done",
        }
      : { title: "Recommendation", detail: "None open for this page", state: "stopped" }
  )
  return steps
}

function ApprovalButtons({ id }: { id: string }) {
  const approval = useRecommendationApproval()
  const pending = approval.isPending ? approval.variables?.decision : null
  const decide = (decision: ApprovalDecision) => {
    if (!approval.isPending) approval.mutate({ id, decision })
  }
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" className="gap-1.5" disabled={approval.isPending} onClick={() => decide("DECLINED")}>
        {pending === "DECLINED" ? <Loader2 className="animate-spin" /> : <X strokeWidth={1.5} />}
        Decline
      </Button>
      <Button size="sm" className="gap-1.5" disabled={approval.isPending} onClick={() => decide("APPROVED")}>
        {pending === "APPROVED" ? <Loader2 className="animate-spin" /> : <Check strokeWidth={1.5} />}
        Approve
      </Button>
    </div>
  )
}

/** What happened to one page and why, in plain words; the full data is in the JSON. */
export function PageJourneyView({ data }: { data: PageClassificationResult }) {
  const classification = data.classification
  const active = data.recommendations.find((item) => item.status === "OPEN" || item.status === "IN_PROGRESS")
  const tiers = classification ? matchedTiers(classification) : []
  const misses = TIER_ORDER.flatMap((tier) => {
    const code = classification?.diagnostics[tier]
    return typeof code === "string" ? [{ tier, code }] : []
  })
  const queries = (active?.queries ?? []).slice(0, MAX_QUERIES)

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {active ? (
            <>
              <Pill>{REASON_LABELS[active.reason] ?? active.reason}</Pill>
              {active.priority ? <Pill>{active.priority}</Pill> : null}
              {active.stale ? <Pill tone="warning">Stale data</Pill> : null}
            </>
          ) : (
            <Pill>{classification?.classification === "NONE" ? "Not flagged" : classification ? "Flagged" : "Not classified"}</Pill>
          )}
        </div>
        <JsonActions
          data={data}
          fileName={jsonFileName("page", data.page.path)}
          title="Full page data"
          description="Classification, evidence and every recommendation for this page."
        />
      </div>

      <StepList steps={journey(data, active)} />

      {tiers.length ? (
        <Section title="Why it was flagged">
          <ul className="space-y-2">
            {tiers.map(([tier, evidence]) => (
              <li key={tier} className="text-sm text-general-foreground">
                <span className="font-medium">
                  {tier} · {TIER_MEANING[tier]}
                </span>
                <span className="block text-general-muted-foreground">{tierWhy(tier, evidence)}</span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {misses.length ? (
        <Section title="Optimize tiers that did not match">
          <ul className="space-y-1 text-sm">
            {misses.map(({ tier, code }) => (
              <li key={tier} className="flex gap-2">
                <span className="w-7 shrink-0 font-medium text-general-foreground">{tier}</span>
                <span className="text-general-muted-foreground">{plainReason(code)}</span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {active?.instructions?.length ? (
        <Section title="What writers are asked to do">
          <ul className="list-disc space-y-1 pl-4 text-sm text-general-foreground">
            {active.instructions.map((instruction) => (
              <li key={instruction.code}>{instruction.text}</li>
            ))}
          </ul>
        </Section>
      ) : null}

      {queries.length ? (
        <Section title="Top searches">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-general-muted-foreground">
              <tr>
                <th className="pb-1.5 font-normal">Search</th>
                <th className="pb-1.5 text-right font-normal">Impressions</th>
                <th className="pb-1.5 text-right font-normal">Position</th>
              </tr>
            </thead>
            <tbody>
              {queries.map((query, index) => (
                <tr key={index} className="border-t border-general-border">
                  <td className="py-1.5 pr-3 text-general-foreground">{String(query.query ?? "—")}</td>
                  <td className="py-1.5 text-right tabular-nums">
                    {typeof query.impressions === "number" ? query.impressions.toLocaleString() : "—"}
                  </td>
                  <td className="py-1.5 text-right tabular-nums">
                    {typeof query.position === "number" ? query.position.toFixed(1) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      ) : null}

      {active?.approvalStatus === "PENDING" ? (
        <Section title="Needs approval">
          <ApprovalButtons id={active.id} />
        </Section>
      ) : null}
    </div>
  )
}

function JourneyLoader({ businessId, pageId }: { businessId: string; pageId: string }) {
  const query = usePageClassification(businessId, pageId)
  if (query.isPending) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    )
  }
  if (query.isError || !query.data) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <p className="text-sm text-general-muted-foreground">This page could not be loaded.</p>
        <Button variant="outline" size="sm" className="gap-2" onClick={() => query.refetch()} disabled={query.isFetching}>
          {query.isFetching ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
          Try again
        </Button>
      </div>
    )
  }
  return <PageJourneyView data={query.data} />
}

/** The page tab: one page's journey, loaded on its own. */
export function PageJourneyPanel({ businessId, pageId }: { businessId: string; pageId: string }) {
  return (
    <section className="rounded-lg border border-general-border bg-white p-5">
      <JourneyLoader businessId={businessId} pageId={pageId} />
    </section>
  )
}

/** Opens a page's journey beside a list without leaving it. */
export function PageJourneySheet({
  businessId,
  page,
  onClose,
}: {
  businessId: string
  page: { sitePageId: string; path: string | null } | null
  onClose: () => void
}) {
  return (
    <Sheet open={Boolean(page)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="!w-full gap-0 overflow-hidden p-0 sm:!max-w-[560px]">
        <SheetHeader className="shrink-0 border-b border-general-border bg-white px-5 py-4 pr-12">
          <SheetTitle className="text-base font-medium">What happened to this page</SheetTitle>
          <SheetDescription className="break-all text-xs">{page?.path ?? ""}</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {page ? <JourneyLoader businessId={businessId} pageId={page.sitePageId} /> : null}
        </div>
        {page ? (
          <div className="shrink-0 border-t border-general-border bg-white px-5 py-3">
            <Button variant="outline" size="sm" className="gap-1.5" asChild>
              <Link href={`/business/${businessId}/analytics/pages/${page.sitePageId}?tab=recommendation`}>
                <ExternalLink strokeWidth={1.5} />
                Open page in Sitemap
              </Link>
            </Button>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
