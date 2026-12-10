import type {
  BillingReconciliationInvoiceStatus,
  BillingReconciliationPlanBreakdown,
  BillingReconciliationReport,
  BillingReconciliationRow,
  BillingReconciliationSubscriptionStatus,
} from "@/types/billing-reconciliation-types";

export type BillingReconciliationStatusTone = "active" | "warning" | "cancelling" | "inactive";

export const BILLING_RECONCILIATION_STATUS_LABELS: Record<BillingReconciliationSubscriptionStatus, string> = {
  active: "Active",
  cancelling: "Cancelling",
  cancelled: "Cancelled",
  replaced: "Replaced",
  past_due: "Past due",
  paused: "Paused",
  one_time: "One-time",
  unknown: "Unknown",
};

export const BILLING_RECONCILIATION_STATUS_TONES: Record<BillingReconciliationSubscriptionStatus, BillingReconciliationStatusTone> = {
  active: "active",
  cancelling: "cancelling",
  cancelled: "inactive",
  replaced: "inactive",
  past_due: "warning",
  paused: "warning",
  one_time: "inactive",
  unknown: "inactive",
};

export const BILLING_RECONCILIATION_INVOICE_STATUS_LABELS: Record<BillingReconciliationInvoiceStatus, string> = {
  open: "Open",
  uncollectible: "Uncollectible",
};

export function getReconciliationStatusLabel(status?: BillingReconciliationSubscriptionStatus | null) {
  return status ? BILLING_RECONCILIATION_STATUS_LABELS[status] || status : "-";
}

export function getReconciliationStatusTone(status?: BillingReconciliationSubscriptionStatus | null) {
  return status ? BILLING_RECONCILIATION_STATUS_TONES[status] || "inactive" : "inactive";
}

export interface BillingReconciliationRowAmounts {
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  refunded: number;
  net: number;
}

// Older report responses only carried `amount`; treat it as the charged total.
export function getReconciliationRowAmounts(row: BillingReconciliationRow): BillingReconciliationRowAmounts {
  const total = row.totalAmount ?? row.amount ?? 0;
  const refunded = row.refundedAmount ?? 0;
  return {
    subtotal: row.subtotal ?? total,
    discount: row.discountAmount ?? 0,
    tax: row.taxAmount ?? 0,
    total,
    refunded,
    net: row.netAmount ?? total - refunded,
  };
}

export interface BillingReconciliationSummaryTotals {
  subtotal: number;
  discount: number;
  tax: number;
  totalCharged: number;
  refunded: number;
  netCollected: number;
  outstanding: number;
  outstandingCount: number;
}

export function getReconciliationSummaryTotals(report: BillingReconciliationReport): BillingReconciliationSummaryTotals {
  const { summary } = report;
  const totalCharged = summary.totalChargedAmount ?? summary.totalBilledAmount ?? 0;
  const refunded = summary.refundedAmount ?? 0;
  const outstandingRows = report.outstandingRows || [];
  return {
    subtotal: summary.subtotalAmount ?? totalCharged,
    discount: summary.discountAmount ?? 0,
    tax: summary.taxAmount ?? 0,
    totalCharged,
    refunded,
    netCollected: summary.netCollectedAmount ?? totalCharged - refunded,
    outstanding: summary.outstandingAmount
      ?? outstandingRows.reduce((sum, row) => sum + Number(row.amountRemaining || 0), 0),
    outstandingCount: summary.outstandingCount ?? new Set(outstandingRows.map((row) => row.invoiceId)).size,
  };
}

export function isBusinessReconciliationRow(row: { rowType: BillingReconciliationRow["rowType"] }) {
  return row.rowType === "business" || row.rowType === "unmatched";
}

export function formatReconciliationAmount(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount || 0);
}

// Tiers are pre-tax unit prices; older responses without tiers fall back to the average subtotal.
export function formatReconciliationPlanBreakdownLabel(entry: BillingReconciliationPlanBreakdown, currency: string) {
  const baseAmount = entry.subtotal ?? entry.amount;
  const tiers = entry.amountBreakdown?.length
    ? entry.amountBreakdown
    : [{ unitAmount: entry.count > 0 ? baseAmount / entry.count : baseAmount, count: entry.count }];

  if (tiers.length === 1 && tiers[0].count === 1) {
    return formatReconciliationAmount(tiers[0].unitAmount, currency);
  }

  return [...tiers]
    .sort((left, right) => right.unitAmount - left.unitAmount)
    .map((tier) => `${tier.count} × ${formatReconciliationAmount(tier.unitAmount, currency)}`)
    .join(", ");
}
