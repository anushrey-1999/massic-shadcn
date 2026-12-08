export type BillingReconciliationRowType =
  | "business"
  | "agency_plan"
  | "agency_add_on"
  | "unmatched";

export type BillingReconciliationMatchStatus =
  | "matched_business"
  | "matched_agency_plan"
  | "matched_agency_add_on"
  | "unmatched";

export type BillingReconciliationPeriod =
  | "month"
  | "last_quarter"
  | "this_quarter"
  | "year_to_date"
  | "all_time";

export type BillingReconciliationChargeType = "recurring" | "upgrade";

export type BillingReconciliationSubscriptionStatus =
  | "active"
  | "cancelling"
  | "cancelled"
  | "replaced"
  | "past_due"
  | "paused"
  | "one_time"
  | "unknown";

export type BillingReconciliationInvoiceStatus = "open" | "uncollectible";

export interface BillingReconciliationRow {
  rowType: BillingReconciliationRowType;
  businessId?: string | null;
  businessName: string;
  planName: string;
  chargeType?: BillingReconciliationChargeType | null;
  detailLabel?: string | null;
  subscriptionStatus?: BillingReconciliationSubscriptionStatus;
  billingPeriodStart: string | null;
  billingPeriodEnd: string | null;
  lastBilledAt: string | null;
  nextBillingAt: string | null;
  invoiceNumber: string;
  invoiceId: string;
  billingDocumentLabel?: string | null;
  billingDocumentUrl?: string | null;
  subtotal?: number;
  discountAmount?: number;
  taxAmount?: number;
  totalAmount?: number;
  refundedAmount?: number;
  netAmount?: number;
  amount: number;
  currency: string;
  stripeSubscriptionId: string | null;
  stripeSubscriptionItemId: string | null;
  matchStatus: BillingReconciliationMatchStatus;
}

export interface BillingReconciliationOutstandingRow {
  rowType: BillingReconciliationRowType;
  businessId?: string | null;
  businessName: string;
  planName: string;
  detailLabel?: string | null;
  subscriptionStatus: BillingReconciliationSubscriptionStatus;
  invoiceStatus: BillingReconciliationInvoiceStatus;
  invoiceNumber: string;
  invoiceId: string;
  billingDocumentUrl?: string | null;
  billingPeriodStart: string | null;
  billingPeriodEnd: string | null;
  createdAt: string | null;
  dueDate: string | null;
  nextPaymentAttemptAt: string | null;
  attemptCount: number;
  amountDue: number;
  amountRemaining: number;
  currency: string;
  stripeSubscriptionId: string | null;
}

export interface BillingReconciliationPlanAmountBreakdown {
  unitAmount: number;
  count: number;
}

export interface BillingReconciliationPlanBreakdown {
  planName: string;
  count: number;
  amount: number;
  subtotal?: number;
  amountBreakdown?: BillingReconciliationPlanAmountBreakdown[];
}

export interface BillingReconciliationWarning {
  type: "invoice_total_mismatch" | "unattributed_charge";
  invoiceId: string;
  invoiceNumber: string;
  paidAmount?: number;
  reportedAmount?: number;
  amount?: number;
  stripeSubscriptionId?: string | null;
}

export interface BillingReconciliationSummary {
  reportMonthLabel: string;
  totalBilledAmount: number;
  totalRows: number;
  planBreakdown: BillingReconciliationPlanBreakdown[];
  subtotalAmount?: number;
  discountAmount?: number;
  taxAmount?: number;
  totalChargedAmount?: number;
  refundedAmount?: number;
  netCollectedAmount?: number;
  outstandingAmount?: number;
  outstandingCount?: number;
  statusCounts?: Partial<Record<BillingReconciliationSubscriptionStatus, number>>;
  warnings?: BillingReconciliationWarning[];
}

export interface BillingReconciliationReport {
  agencyName: string;
  month: string;
  monthLabel: string;
  period?: BillingReconciliationPeriod;
  periodLabel?: string;
  startDate?: string | null;
  endDate?: string | null;
  rows: BillingReconciliationRow[];
  outstandingRows?: BillingReconciliationOutstandingRow[];
  summary: BillingReconciliationSummary;
}
