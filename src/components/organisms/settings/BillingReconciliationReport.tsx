"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Table, TableBody, TableCell, TableElement, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertTriangle,
  ChartSpline,
  File,
  FileSpreadsheet,
  Gem,
  Loader2,
  Puzzle,
  ReceiptText,
  Target,
  Zap,
} from "lucide-react";
import type {
  BillingReconciliationOutstandingRow,
  BillingReconciliationReport as BillingReconciliationReportData,
  BillingReconciliationRow,
  BillingReconciliationSubscriptionStatus,
} from "@/types/billing-reconciliation-types";
import {
  BILLING_RECONCILIATION_INVOICE_STATUS_LABELS,
  type BillingReconciliationStatusTone,
  formatReconciliationAmount,
  formatReconciliationPlanBreakdownLabel,
  getReconciliationRowAmounts,
  getReconciliationStatusLabel,
  getReconciliationStatusTone,
  getReconciliationSummaryTotals,
  isBusinessReconciliationRow,
} from "@/utils/billing-reconciliation-format";
import { cn } from "@/lib/utils";

interface BillingReconciliationReportProps {
  report: BillingReconciliationReportData;
  onDownloadCsv: () => void;
  onDownloadPdf: () => void;
  onGenerateReport?: () => void;
  isDownloadingPdf?: boolean;
  isGeneratingReport?: boolean;
}

const HEAD_CLASS_NAME = "px-2 py-[7.5px] text-xs font-medium leading-normal tracking-[0.18px] text-[#A3A3A3]";
const CELL_CLASS_NAME = "px-2 py-1.5 text-xs font-normal leading-normal tracking-[0.18px] text-muted-foreground";
const AMOUNT_CELL_CLASS_NAME = "px-2 py-1.5 text-right text-xs font-medium leading-normal tracking-[0.18px] text-secondary-foreground tabular-nums";

const STATUS_TONE_CLASS_NAMES: Record<BillingReconciliationStatusTone, string> = {
  active: "bg-[#DCFCE7] text-[#166534] hover:bg-[#DCFCE7]",
  warning: "bg-[#FEF3C7] text-[#92400E] hover:bg-[#FEF3C7]",
  cancelling: "bg-[#FEE2E2] text-[#991B1B] hover:bg-[#FEE2E2]",
  inactive: "bg-[#F3F4F6] text-[#6B7280] hover:bg-[#F3F4F6]",
};

function formatDate(value?: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatShortDate(value?: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function formatBillingPeriod(start?: string | null, end?: string | null) {
  const formattedStart = formatShortDate(start);
  const formattedEnd = formatDate(end);
  if (formattedStart === "-" && formattedEnd === "-") return "-";
  return `${formattedStart} - ${formattedEnd}`;
}

function formatNegativeAmount(amount: number, currency: string) {
  return amount > 0 ? `-${formatReconciliationAmount(amount, currency)}` : formatReconciliationAmount(0, currency);
}

function getReportLabel(report: BillingReconciliationReportData) {
  return report.periodLabel || report.monthLabel;
}

function getPlanIcon(planName: string) {
  const normalizedPlanName = planName.toLowerCase();

  if (normalizedPlanName.includes("growth")) return Zap;
  if (normalizedPlanName.includes("starter")) return ChartSpline;
  if (normalizedPlanName.includes("core")) return Puzzle;
  if (normalizedPlanName.includes("opportunit")) return Target;
  if (normalizedPlanName.includes("execution") || normalizedPlanName.includes("credit")) return Gem;

  return Zap;
}

function getBillingDocumentDisplay(row: BillingReconciliationRow) {
  const rawLabel = row.billingDocumentLabel || row.invoiceNumber || "-";
  const normalizedLabel = rawLabel.toLowerCase();

  if (row.rowType === "agency_add_on") {
    const isReceipt = normalizedLabel.includes("receipt");
    const hasDocumentUrl = Boolean(row.billingDocumentUrl);
    return {
      primaryLabel: isReceipt
        ? "Execution credits receipt"
        : hasDocumentUrl
          ? "Execution credits invoice"
          : "Execution credits payment",
      secondaryLabel: isReceipt ? null : rawLabel,
    };
  }

  if (row.chargeType === "upgrade") {
    const isReceipt = normalizedLabel.includes("receipt");
    return {
      primaryLabel: isReceipt ? "Upgrade receipt" : "Upgrade payment",
      secondaryLabel: isReceipt ? null : rawLabel,
    };
  }

  return {
    primaryLabel: rawLabel,
    secondaryLabel: null,
  };
}

function BillingDocumentLink({
  primaryLabel,
  secondaryLabel,
  url,
}: {
  primaryLabel: string;
  secondaryLabel?: string | null;
  url?: string | null;
}) {
  return (
    <div className="min-w-0">
      {url ? (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          title="Click to open this billing document in Stripe"
          className="block truncate text-[#2563EB] transition hover:text-primary"
        >
          {primaryLabel}
        </a>
      ) : (
        <span className="block truncate">{primaryLabel}</span>
      )}
      {secondaryLabel ? (
        <div className="truncate text-[10px] font-normal leading-normal tracking-[0.15px] text-muted-foreground">
          {secondaryLabel}
        </div>
      ) : null}
    </div>
  );
}

function PlanBadge({
  planName,
  className,
  tinted = false,
}: {
  planName: string;
  className?: string;
  tinted?: boolean;
}) {
  const Icon = getPlanIcon(planName);

  return (
    <Badge
      variant="secondary"
      className={cn(
        "inline-flex min-h-6 gap-1.5 rounded-lg border-0 px-2 py-[3px] text-[10px] font-medium leading-normal tracking-[0.15px] text-muted-foreground",
        tinted ? "bg-[#418770]/10 hover:bg-[#418770]/10" : "bg-secondary hover:bg-secondary",
        className
      )}
    >
      <Icon className="size-3 shrink-0 text-muted-foreground" />
      <span className="truncate">{planName}</span>
    </Badge>
  );
}

function StatusBadge({
  status,
  label,
  tone,
}: {
  status?: BillingReconciliationSubscriptionStatus | null;
  label?: string;
  tone?: BillingReconciliationStatusTone;
}) {
  const resolvedTone = tone || getReconciliationStatusTone(status);
  return (
    <Badge
      variant="secondary"
      className={cn(
        "min-h-5 rounded border-0 px-2 py-[2px] text-[10px] font-medium leading-normal tracking-[0.15px]",
        STATUS_TONE_CLASS_NAMES[resolvedTone]
      )}
    >
      {label || getReconciliationStatusLabel(status)}
    </Badge>
  );
}

function SummaryStat({ label, value, detail }: { label: string; value: string; detail: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-[#418770]/5 px-4 py-3">
      <div className="font-mono text-xs font-normal leading-normal text-muted-foreground">{label}</div>
      <div className="mt-2 truncate text-2xl font-medium leading-[1.2] tracking-[-0.48px] text-foreground tabular-nums">
        {value}
      </div>
      <div className="mt-2 text-[10px] font-medium leading-normal tracking-[0.15px] text-secondary-foreground">
        {detail}
      </div>
    </div>
  );
}

function SectionHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div className="space-y-0.5">
      <div className="text-base font-medium leading-normal text-foreground">{title}</div>
      {description ? (
        <div className="text-xs font-normal leading-normal text-muted-foreground">{description}</div>
      ) : null}
    </div>
  );
}

interface AmountColumnVisibility {
  showDiscount: boolean;
  showRefunds: boolean;
}

function AmountHeads({ showDiscount, showRefunds }: AmountColumnVisibility) {
  return (
    <>
      <TableHead className={cn("w-[84px] text-right", HEAD_CLASS_NAME)}>Subtotal</TableHead>
      {showDiscount ? <TableHead className={cn("w-[84px] text-right", HEAD_CLASS_NAME)}>Discount</TableHead> : null}
      <TableHead className={cn("w-[72px] text-right", HEAD_CLASS_NAME)}>Tax</TableHead>
      <TableHead className={cn("w-[88px] text-right", HEAD_CLASS_NAME)}>Total</TableHead>
      {showRefunds ? (
        <>
          <TableHead className={cn("w-[84px] text-right", HEAD_CLASS_NAME)}>Refunded</TableHead>
          <TableHead className={cn("w-[88px] text-right", HEAD_CLASS_NAME)}>Net</TableHead>
        </>
      ) : null}
    </>
  );
}

function AmountCells({ row, showDiscount, showRefunds }: AmountColumnVisibility & { row: BillingReconciliationRow }) {
  const amounts = getReconciliationRowAmounts(row);
  return (
    <>
      <TableCell className={cn(AMOUNT_CELL_CLASS_NAME, "font-normal text-muted-foreground")}>
        {formatReconciliationAmount(amounts.subtotal, row.currency)}
      </TableCell>
      {showDiscount ? (
        <TableCell className={cn(AMOUNT_CELL_CLASS_NAME, "font-normal text-muted-foreground")}>
          {amounts.discount > 0 ? formatNegativeAmount(amounts.discount, row.currency) : "-"}
        </TableCell>
      ) : null}
      <TableCell className={cn(AMOUNT_CELL_CLASS_NAME, "font-normal text-muted-foreground")}>
        {formatReconciliationAmount(amounts.tax, row.currency)}
      </TableCell>
      <TableCell className={AMOUNT_CELL_CLASS_NAME}>
        {formatReconciliationAmount(amounts.total, row.currency)}
      </TableCell>
      {showRefunds ? (
        <>
          <TableCell className={cn(AMOUNT_CELL_CLASS_NAME, "font-normal text-muted-foreground")}>
            {amounts.refunded > 0 ? formatNegativeAmount(amounts.refunded, row.currency) : "-"}
          </TableCell>
          <TableCell className={AMOUNT_CELL_CLASS_NAME}>
            {formatReconciliationAmount(amounts.net, row.currency)}
          </TableCell>
        </>
      ) : null}
    </>
  );
}

function getAmountColumnWidth({ showDiscount, showRefunds }: AmountColumnVisibility) {
  return 84 + 72 + 88 + (showDiscount ? 84 : 0) + (showRefunds ? 172 : 0);
}

function BusinessNameCell({ row }: { row: BillingReconciliationRow }) {
  const isUnattributed = row.rowType === "unmatched";
  const secondaryLabel = isUnattributed ? row.stripeSubscriptionId : null;

  return (
    <div className="min-w-0">
      <div className="flex min-w-0 items-center gap-1.5">
        {isUnattributed ? <AlertTriangle className="size-3 shrink-0 text-[#92400E]" /> : null}
        <span className="truncate">{row.businessName}</span>
      </div>
      {secondaryLabel ? (
        <div className="truncate text-[10px] font-normal leading-normal tracking-[0.15px] text-muted-foreground">
          {secondaryLabel}
        </div>
      ) : null}
    </div>
  );
}

function OutstandingSection({
  rows,
  reportLabel,
  totalAmount,
  invoiceCount,
  currency,
}: {
  rows: BillingReconciliationOutstandingRow[];
  reportLabel: string;
  totalAmount: number;
  invoiceCount: number;
  currency: string;
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-end justify-between gap-4">
        <SectionHeading
          title="Outstanding / unpaid"
          description="Open invoices Stripe has not collected yet. These are not included in the totals above."
        />
        {rows.length > 0 ? (
          <div className="shrink-0 text-right text-xs font-medium leading-normal text-secondary-foreground tabular-nums">
            {invoiceCount} invoice{invoiceCount === 1 ? "" : "s"} · {formatReconciliationAmount(totalAmount, currency)} due
          </div>
        ) : null}
      </div>

      <Table className="rounded-lg border border-border">
        <TableElement className="table-fixed min-w-[1032px]">
          <TableHeader>
            <TableRow className="h-[33px] bg-background">
              <TableHead className={cn("w-[160px]", HEAD_CLASS_NAME)}>Business Name</TableHead>
              <TableHead className={cn("w-[120px]", HEAD_CLASS_NAME)}>Plan</TableHead>
              <TableHead className={cn("w-[96px]", HEAD_CLASS_NAME)}>Subscription</TableHead>
              <TableHead className={cn("w-[104px]", HEAD_CLASS_NAME)}>Invoice Status</TableHead>
              <TableHead className={cn("w-[140px]", HEAD_CLASS_NAME)}>Billing Period</TableHead>
              <TableHead className={cn("w-[104px]", HEAD_CLASS_NAME)}>Created</TableHead>
              <TableHead className={cn("w-[96px]", HEAD_CLASS_NAME)}>Next Retry</TableHead>
              <TableHead className={cn("w-[124px]", HEAD_CLASS_NAME)}>Invoice</TableHead>
              <TableHead className={cn("w-[88px] text-right", HEAD_CLASS_NAME)}>Amount Due</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="h-16 px-2 text-center text-sm text-muted-foreground">
                  No unpaid invoices for {reportLabel}.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row, index) => (
                <TableRow key={`${row.invoiceId}-${index}`} className="h-9">
                  <TableCell className="px-2 py-1.5 text-xs font-medium leading-normal tracking-[0.18px] text-secondary-foreground">
                    <div className="truncate">{row.businessName}</div>
                  </TableCell>
                  <TableCell className="px-2 py-1.5">
                    <PlanBadge planName={row.planName} />
                  </TableCell>
                  <TableCell className="px-2 py-1.5">
                    <StatusBadge status={row.subscriptionStatus} />
                  </TableCell>
                  <TableCell className="px-2 py-1.5">
                    <StatusBadge
                      label={`${BILLING_RECONCILIATION_INVOICE_STATUS_LABELS[row.invoiceStatus] || row.invoiceStatus}${row.attemptCount > 0 ? ` · ${row.attemptCount} tries` : ""}`}
                      tone={row.invoiceStatus === "open" ? "warning" : "cancelling"}
                    />
                  </TableCell>
                  <TableCell className={CELL_CLASS_NAME}>
                    <div className="truncate">{formatBillingPeriod(row.billingPeriodStart, row.billingPeriodEnd)}</div>
                  </TableCell>
                  <TableCell className={CELL_CLASS_NAME}>
                    <div className="truncate">{formatDate(row.createdAt)}</div>
                  </TableCell>
                  <TableCell className={CELL_CLASS_NAME}>
                    <div className="truncate">{formatDate(row.nextPaymentAttemptAt)}</div>
                  </TableCell>
                  <TableCell className="px-2 py-1.5 text-xs font-normal leading-normal tracking-[0.18px]">
                    <BillingDocumentLink primaryLabel={row.invoiceNumber} url={row.billingDocumentUrl} />
                  </TableCell>
                  <TableCell className={AMOUNT_CELL_CLASS_NAME}>
                    {formatReconciliationAmount(row.amountRemaining, row.currency)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </TableElement>
      </Table>
    </div>
  );
}

export function BillingReconciliationReport({
  report,
  onDownloadCsv,
  onDownloadPdf,
  onGenerateReport,
  isDownloadingPdf = false,
  isGeneratingReport = false,
}: BillingReconciliationReportProps) {
  const primaryCurrency = report.rows[0]?.currency || report.outstandingRows?.[0]?.currency || "USD";
  const subscriptionRows = report.rows.filter(isBusinessReconciliationRow);
  const agencyRows = report.rows.filter((row) => row.rowType === "agency_plan" || row.rowType === "agency_add_on");
  const outstandingRows = report.outstandingRows || [];
  const reportLabel = getReportLabel(report);
  const totals = getReconciliationSummaryTotals(report);
  const warnings = report.summary.warnings || [];
  const amountColumns: AmountColumnVisibility = {
    showDiscount: report.rows.some((row) => (row.discountAmount ?? 0) > 0),
    showRefunds: report.rows.some((row) => (row.refundedAmount ?? 0) > 0),
  };
  const amountColumnWidth = getAmountColumnWidth(amountColumns);
  const businessColumnCount = 7 + 3 + (amountColumns.showDiscount ? 1 : 0) + (amountColumns.showRefunds ? 2 : 0);

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="flex items-start justify-between px-6 pb-6 pr-16 pt-9">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <ReceiptText className="size-[29px] shrink-0 text-foreground" />
            <h2 className="truncate text-2xl font-semibold leading-[1.2] tracking-[-0.48px] text-foreground">
              {reportLabel} Billing Report
            </h2>
          </div>
          <Badge
            variant="secondary"
            className="min-h-6 shrink-0 rounded-lg border-0 px-2 py-[3px] text-xs font-medium leading-normal tracking-[0.18px]"
          >
            {report.agencyName}
          </Badge>
        </div>

        {onGenerateReport ? (
          <Button
            onClick={onGenerateReport}
            disabled={isGeneratingReport}
            className="min-h-9 shrink-0 rounded-lg px-4 py-[7.5px] text-sm font-medium"
          >
            {isGeneratingReport ? "Generating..." : "Generate New Report"}
          </Button>
        ) : null}
      </div>

      <div className="h-px shrink-0 bg-border" />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="space-y-6 px-6 py-6">
          <div className="space-y-2.5">
            <div className="grid gap-2.5 sm:grid-cols-3">
              <SummaryStat
                label="TOTAL CHARGED"
                value={formatReconciliationAmount(totals.totalCharged, primaryCurrency)}
                detail={
                  <>
                    {formatReconciliationAmount(totals.subtotal, primaryCurrency)} subtotal
                    {totals.discount > 0 ? ` · ${formatNegativeAmount(totals.discount, primaryCurrency)} discounts` : ""}
                    {` · ${formatReconciliationAmount(totals.tax, primaryCurrency)} tax`}
                  </>
                }
              />
              <SummaryStat
                label="REFUNDS"
                value={formatNegativeAmount(totals.refunded, primaryCurrency)}
                detail="Refunded against charges in this period"
              />
              <SummaryStat
                label="NET COLLECTED"
                value={formatReconciliationAmount(totals.netCollected, primaryCurrency)}
                detail={`${report.summary.totalRows} charge${report.summary.totalRows === 1 ? "" : "s"} included in this reconciliation`}
              />
            </div>

            <div className="rounded-xl border border-border bg-[#418770]/5 px-4 py-3">
              <div className="font-mono text-xs font-normal leading-normal text-muted-foreground">
                PLANS BILLED
              </div>
              <div className="mt-2 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                {report.summary.planBreakdown.length > 0 ? (
                  report.summary.planBreakdown.map((entry) => (
                    <div key={entry.planName} className="min-w-0 space-y-1">
                      <div className="flex items-end gap-1.5">
                        <span className="shrink-0 text-2xl font-medium leading-[1.2] tracking-[-0.48px] text-foreground">
                          {entry.count}
                        </span>
                        <span className="min-w-0 pb-0.5 text-[10px] font-normal leading-snug tracking-[0.15px] text-[#A3A3A3]">
                          {formatReconciliationPlanBreakdownLabel(entry, primaryCurrency)}
                        </span>
                      </div>
                      <PlanBadge planName={entry.planName} tinted className="w-full justify-center" />
                    </div>
                  ))
                ) : (
                  <div className="text-sm text-muted-foreground">No charges</div>
                )}
              </div>
            </div>

            {warnings.length > 0 ? (
              <div className="flex gap-2 rounded-lg bg-[#FEF3C7] px-3 py-2 text-xs leading-normal text-[#92400E]">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                <div className="space-y-0.5">
                  <div className="font-medium">
                    {warnings.length} item{warnings.length === 1 ? "" : "s"} need review before closing this period
                  </div>
                  {warnings.slice(0, 5).map((warning, index) => (
                    <div key={`${warning.type}-${warning.invoiceId}-${index}`}>
                      {warning.type === "invoice_total_mismatch"
                        ? `${warning.invoiceNumber}: Stripe collected ${formatReconciliationAmount(warning.paidAmount ?? 0, primaryCurrency)}, report lines total ${formatReconciliationAmount(warning.reportedAmount ?? 0, primaryCurrency)}`
                        : `${warning.invoiceNumber}: ${formatReconciliationAmount(warning.amount ?? 0, primaryCurrency)} could not be matched to a business`}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <div className="space-y-2.5">
            <SectionHeading title="Business charges" />

            <Table className="rounded-lg border border-border">
              <TableElement className="table-fixed" style={{ minWidth: 848 + amountColumnWidth }}>
                <TableHeader>
                  <TableRow className="h-[33px] bg-background">
                    <TableHead className={cn("w-[160px]", HEAD_CLASS_NAME)}>Business Name</TableHead>
                    <TableHead className={cn("w-[120px]", HEAD_CLASS_NAME)}>Plan</TableHead>
                    <TableHead className={cn("w-[96px]", HEAD_CLASS_NAME)}>Status</TableHead>
                    <TableHead className={cn("w-[140px]", HEAD_CLASS_NAME)}>Billing Period</TableHead>
                    <TableHead className={cn("w-[104px]", HEAD_CLASS_NAME)}>Paid On</TableHead>
                    <TableHead className={cn("w-[104px]", HEAD_CLASS_NAME)}>Next Billing</TableHead>
                    <TableHead className={cn("w-[124px]", HEAD_CLASS_NAME)}>Invoice</TableHead>
                    <AmountHeads {...amountColumns} />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {subscriptionRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={businessColumnCount} className="h-24 px-2 text-center text-sm text-muted-foreground">
                        No business charges were found for {reportLabel}.
                      </TableCell>
                    </TableRow>
                  ) : (
                    subscriptionRows.map((row) => {
                      const documentDisplay = getBillingDocumentDisplay(row);

                      return (
                        <TableRow
                          key={`${row.invoiceId}-${row.stripeSubscriptionItemId || row.invoiceNumber}-${row.businessName}-${row.billingPeriodStart}`}
                          className="h-9"
                        >
                          <TableCell className="px-2 py-1.5 text-xs font-medium leading-normal tracking-[0.18px] text-secondary-foreground">
                            <BusinessNameCell row={row} />
                          </TableCell>
                          <TableCell className="px-2 py-1.5">
                            <div className="min-w-0 space-y-0.5">
                              <PlanBadge planName={row.planName} />
                              {row.chargeType === "upgrade" && row.detailLabel ? (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <p className="cursor-default truncate text-[10px] font-normal leading-normal tracking-[0.15px] text-muted-foreground">
                                      {row.detailLabel}
                                    </p>
                                  </TooltipTrigger>
                                  <TooltipContent side="top" className="max-w-xs text-xs">
                                    {row.detailLabel}
                                  </TooltipContent>
                                </Tooltip>
                              ) : row.detailLabel && row.detailLabel !== "Recurring subscription" ? (
                                <p className="truncate text-[10px] font-normal leading-normal tracking-[0.15px] text-muted-foreground">
                                  {row.detailLabel}
                                </p>
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell className="px-2 py-1.5">
                            {row.rowType === "unmatched" ? (
                              <StatusBadge label="Unattributed" tone="warning" />
                            ) : (
                              <StatusBadge status={row.subscriptionStatus} />
                            )}
                          </TableCell>
                          <TableCell className={CELL_CLASS_NAME}>
                            <div className="truncate">{formatBillingPeriod(row.billingPeriodStart, row.billingPeriodEnd)}</div>
                          </TableCell>
                          <TableCell className={CELL_CLASS_NAME}>
                            <div className="truncate">{formatDate(row.lastBilledAt)}</div>
                          </TableCell>
                          <TableCell className={CELL_CLASS_NAME}>
                            <div className="truncate">{formatDate(row.nextBillingAt)}</div>
                          </TableCell>
                          <TableCell className="px-2 py-1.5 text-xs font-normal leading-normal tracking-[0.18px]">
                            <BillingDocumentLink
                              primaryLabel={documentDisplay.primaryLabel}
                              secondaryLabel={documentDisplay.secondaryLabel}
                              url={row.billingDocumentUrl}
                            />
                          </TableCell>
                          <AmountCells row={row} {...amountColumns} />
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </TableElement>
            </Table>
          </div>

          {agencyRows.length > 0 ? (
            <div className="space-y-2.5">
              <SectionHeading title="Agency-level billing" />

              <Table className="rounded-lg border border-border">
                <TableElement className="table-fixed" style={{ minWidth: 640 + amountColumnWidth }}>
                  <TableHeader>
                    <TableRow className="h-[33px] bg-background">
                      <TableHead className={cn("w-[160px]", HEAD_CLASS_NAME)}>Item</TableHead>
                      <TableHead className={cn("w-[96px]", HEAD_CLASS_NAME)}>Status</TableHead>
                      <TableHead className={cn("w-[156px]", HEAD_CLASS_NAME)}>Details</TableHead>
                      <TableHead className={cn("w-[104px]", HEAD_CLASS_NAME)}>Paid On</TableHead>
                      <TableHead className={cn("w-[124px]", HEAD_CLASS_NAME)}>Invoice/Receipt</TableHead>
                      <AmountHeads {...amountColumns} />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {agencyRows.map((row) => {
                      const documentDisplay = getBillingDocumentDisplay(row);

                      return (
                        <TableRow key={`${row.invoiceId}-${row.planName}-${row.billingPeriodStart}`} className="h-[30px]">
                          <TableCell className="px-2 py-1.5 text-xs font-medium leading-normal tracking-[0.18px] text-secondary-foreground">
                            <div className="truncate">{row.planName}</div>
                          </TableCell>
                          <TableCell className="px-2 py-1.5">
                            <StatusBadge status={row.subscriptionStatus} />
                          </TableCell>
                          <TableCell className={CELL_CLASS_NAME}>
                            <div className="truncate">{row.detailLabel || (row.rowType === "agency_plan" ? "Agency-wide plan" : "-")}</div>
                          </TableCell>
                          <TableCell className={CELL_CLASS_NAME}>
                            <div className="truncate">{formatDate(row.lastBilledAt)}</div>
                          </TableCell>
                          <TableCell className="px-2 py-1.5 text-xs font-normal leading-normal tracking-[0.18px]">
                            <BillingDocumentLink
                              primaryLabel={documentDisplay.primaryLabel}
                              secondaryLabel={documentDisplay.secondaryLabel}
                              url={row.billingDocumentUrl}
                            />
                          </TableCell>
                          <AmountCells row={row} {...amountColumns} />
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </TableElement>
              </Table>
            </div>
          ) : null}

          <div className="h-px bg-border" />

          <OutstandingSection
            rows={outstandingRows}
            reportLabel={reportLabel}
            totalAmount={totals.outstanding}
            invoiceCount={totals.outstandingCount}
            currency={primaryCurrency}
          />
        </div>
      </div>

      <div className="flex shrink-0 justify-end gap-3 bg-background px-6 py-4">
        <Button
          variant="secondary"
          onClick={onDownloadCsv}
          className="min-h-10 rounded-lg px-6 py-[9.5px] text-sm font-medium"
        >
          <FileSpreadsheet className="mr-2 size-[13.25px]" />
          Download CSV
        </Button>
        <Button
          variant="secondary"
          onClick={onDownloadPdf}
          disabled={isDownloadingPdf}
          className="min-h-10 rounded-lg px-6 py-[9.5px] text-sm font-medium"
        >
          {isDownloadingPdf ? (
            <Loader2 className="mr-2 size-[13.25px] animate-spin" />
          ) : (
            <File className="mr-2 size-[13.25px]" />
          )}
          Download PDF
        </Button>
      </div>
    </div>
  );
}
