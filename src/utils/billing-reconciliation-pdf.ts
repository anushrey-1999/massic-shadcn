import type {
  BillingReconciliationReport,
  BillingReconciliationRow,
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

export const BILLING_RECONCILIATION_CSS = `
  @page {
    size: Letter landscape;
  }

  * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }

  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
    background: #ffffff;
    color: #0a0a0a;
    padding: 0;
  }

  .page {
    display: flex;
    flex-direction: column;
    gap: 24px;
    padding: 36px 24px 24px;
  }

  .reportHeader {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding-bottom: 24px;
    border-bottom: 1px solid #e5e5e5;
  }

  .headerTitleWrap {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .headerTitleGroup {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  .receiptIcon {
    width: 29px;
    height: 29px;
    border: 1.8px solid #0a0a0a;
    border-radius: 2px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: #0a0a0a;
    font-size: 14px;
    line-height: 1;
    flex: 0 0 auto;
  }

  .headerTitle {
    font-size: 24px;
    line-height: 1.2;
    font-weight: 600;
    letter-spacing: -0.48px;
    color: #0a0a0a;
    overflow-wrap: anywhere;
  }

  .agencyBadge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 24px;
    padding: 3px 8px;
    border-radius: 8px;
    background: #f5f5f5;
    color: #171717;
    font-size: 12px;
    line-height: 1.5;
    font-weight: 500;
    letter-spacing: 0.18px;
    white-space: nowrap;
  }

  .summaryCard {
    border: 1px solid #e5e5e5;
    border-radius: 12px;
    background: rgba(65, 135, 112, 0.05);
    padding: 12px 16px;
    min-height: 107px;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .summaryLabel {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;
    font-size: 12px;
    font-weight: 400;
    line-height: 1.5;
    color: #737373;
    text-transform: uppercase;
  }

  .summaryValue {
    margin-top: 8px;
    font-size: 24px;
    line-height: 1.2;
    color: #0a0a0a;
    font-weight: 600;
    letter-spacing: -0.48px;
    overflow-wrap: anywhere;
  }

  .summarySubtext {
    margin-top: 8px;
    font-size: 10px;
    line-height: 1.5;
    color: #171717;
    font-weight: 500;
    letter-spacing: 0.15px;
    overflow-wrap: anywhere;
  }

  .planGrid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-top: 8px;
  }

  .planMetric {
    min-width: 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .planMetricTop {
    display: flex;
    align-items: flex-end;
    gap: 6px;
  }

  .planCount {
    flex-shrink: 0;
    font-size: 24px;
    line-height: 1.2;
    font-weight: 600;
    letter-spacing: -0.48px;
    color: #0a0a0a;
  }

  .planAmount {
    min-width: 0;
    padding-bottom: 2px;
    font-size: 10px;
    line-height: 1.4;
    font-weight: 400;
    letter-spacing: 0.15px;
    color: #a3a3a3;
    overflow-wrap: anywhere;
    word-break: break-word;
  }

  .planDetail {
    margin-top: 4px;
    font-size: 10px;
    line-height: 1.4;
    color: #737373;
  }

  .planPill {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 24px;
    width: 100%;
    padding: 3px 8px;
    border-radius: 8px;
    background: rgba(65, 135, 112, 0.1);
    color: #737373;
    font-size: 10px;
    line-height: 1.5;
    font-weight: 500;
    letter-spacing: 0.15px;
    text-align: center;
    overflow-wrap: anywhere;
    word-break: break-word;
  }

  .tableWrap {
    border: 1px solid #e5e5e5;
    border-radius: 8px;
    overflow: hidden;
    width: 100%;
    max-width: 100%;
  }

  .sectionTitle {
    margin-bottom: 10px;
    font-size: 16px;
    line-height: 1.5;
    font-weight: 500;
    color: #0a0a0a;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    table-layout: auto;
    max-width: 100%;
  }

  thead {
    display: table-header-group;
  }

  thead tr {
    background: #ffffff;
  }

  tr {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  th {
    text-align: left;
    padding: 7.5px 4px;
    border-bottom: 1px solid #e5e5e5;
    font-size: 10px;
    font-weight: 500;
    line-height: 1.4;
    letter-spacing: 0.15px;
    color: #a3a3a3;
  }

  td {
    padding: 6px 4px;
    border-bottom: 1px solid #e5e5e5;
    vertical-align: middle;
    font-size: 10px;
    line-height: 1.4;
    letter-spacing: 0.15px;
    color: #737373;
    word-wrap: break-word;
    overflow-wrap: break-word;
    word-break: normal;
    max-width: 0;
  }

  tbody tr:last-child td {
    border-bottom: 0;
  }

  .colBusiness { width: 15%; }
  .colDetails { width: 22%; }
  .colAmountHead { text-align: right; white-space: nowrap; }

  td.nowrap,
  td.amount,
  td.invoice {
    max-width: none;
    white-space: nowrap;
  }

  td.nowrap .badge {
    max-width: 110px;
  }

  .summaryStats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .summaryStats .summaryCard {
    min-height: 0;
  }

  .planGrid--wide {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }

  .warningBox {
    border-radius: 8px;
    background: #fef3c7;
    color: #92400e;
    padding: 8px 12px;
    font-size: 10px;
    line-height: 1.5;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .warningTitle {
    font-weight: 500;
  }

  .sectionSubtitle {
    margin-top: -6px;
    margin-bottom: 10px;
    font-size: 10px;
    line-height: 1.5;
    color: #737373;
  }

  .sectionDivider {
    height: 1px;
    background: #e5e5e5;
  }

  .detail {
    margin-top: 2px;
    font-size: 9px;
    line-height: 1.3;
    color: #737373;
    overflow-wrap: anywhere;
  }

  .status {
    display: inline-flex;
    align-items: center;
    min-height: 18px;
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 9px;
    line-height: 1.3;
    font-weight: 500;
    letter-spacing: 0.12px;
    white-space: nowrap;
  }

  .status--active { background: #dcfce7; color: #166534; }
  .status--warning { background: #fef3c7; color: #92400e; }
  .status--cancelling { background: #fee2e2; color: #991b1b; }
  .status--inactive { background: #f3f4f6; color: #6b7280; }

  .business {
    font-size: 10px;
    line-height: 1.4;
    letter-spacing: 0.15px;
    font-weight: 500;
    color: #171717;
    word-wrap: break-word;
    overflow-wrap: break-word;
  }

  .badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    max-width: 100%;
    min-height: 20px;
    padding: 2px 6px;
    border-radius: 6px;
    background: #f5f5f5;
    font-size: 9px;
    line-height: 1.3;
    color: #737373;
    font-weight: 500;
    letter-spacing: 0.12px;
    text-align: center;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .invoice {
    color: #2563eb;
    font-weight: 400;
    font-size: 10px;
    line-height: 1.4;
    letter-spacing: 0.15px;
    word-wrap: break-word;
    overflow-wrap: break-word;
  }

  .amount {
    text-align: right;
    color: #171717;
    font-weight: 500;
    font-size: 10px;
    line-height: 1.4;
    letter-spacing: 0.15px;
    white-space: nowrap;
  }

  .empty {
    padding: 28px 16px;
    text-align: center;
    color: #737373;
    font-size: 14px;
  }
`;

function escapeHtml(value: string) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildDocumentHtml(label?: string | null, url?: string | null) {
  const safeLabel = escapeHtml(label || "-");
  if (!url) {
    return safeLabel;
  }

  return `<a href="${escapeHtml(url)}" style="color:#2563eb;text-decoration:none;">${safeLabel}</a>`;
}

function getBillingDocumentDisplay(row: BillingReconciliationReport["rows"][number]) {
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

function buildBillingDocumentCell(row: BillingReconciliationReport["rows"][number]) {
  const { primaryLabel, secondaryLabel } = getBillingDocumentDisplay(row);
  const primary = buildDocumentHtml(primaryLabel, row.billingDocumentUrl);
  const secondary = secondaryLabel
    ? `<div style="margin-top:4px;font-size:10px;font-weight:400;color:#737373;">${escapeHtml(secondaryLabel)}</div>`
    : "";

  return `${primary}${secondary}`;
}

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

function buildStatusBadge(label: string, tone: BillingReconciliationStatusTone) {
  return `<span class="status status--${tone}">${escapeHtml(label)}</span>`;
}

function buildRowStatusBadge(row: BillingReconciliationRow) {
  if (row.rowType === "unmatched") {
    return buildStatusBadge("Unattributed", "warning");
  }
  return buildStatusBadge(
    getReconciliationStatusLabel(row.subscriptionStatus),
    getReconciliationStatusTone(row.subscriptionStatus)
  );
}

interface AmountColumnVisibility {
  showDiscount: boolean;
  showRefunds: boolean;
}

function buildAmountHeads({ showDiscount, showRefunds }: AmountColumnVisibility) {
  return [
    `<th class="colAmountHead">Subtotal</th>`,
    showDiscount ? `<th class="colAmountHead">Discount</th>` : "",
    `<th class="colAmountHead">Tax</th>`,
    `<th class="colAmountHead">Total</th>`,
    showRefunds ? `<th class="colAmountHead">Refunded</th><th class="colAmountHead">Net</th>` : "",
  ].join("");
}

function buildAmountCells(row: BillingReconciliationRow, { showDiscount, showRefunds }: AmountColumnVisibility) {
  const amounts = getReconciliationRowAmounts(row);
  return [
    `<td class="amount">${escapeHtml(formatReconciliationAmount(amounts.subtotal, row.currency))}</td>`,
    showDiscount
      ? `<td class="amount">${escapeHtml(amounts.discount > 0 ? formatNegativeAmount(amounts.discount, row.currency) : "-")}</td>`
      : "",
    `<td class="amount">${escapeHtml(formatReconciliationAmount(amounts.tax, row.currency))}</td>`,
    `<td class="amount">${escapeHtml(formatReconciliationAmount(amounts.total, row.currency))}</td>`,
    showRefunds
      ? `<td class="amount">${escapeHtml(amounts.refunded > 0 ? formatNegativeAmount(amounts.refunded, row.currency) : "-")}</td>`
        + `<td class="amount">${escapeHtml(formatReconciliationAmount(amounts.net, row.currency))}</td>`
      : "",
  ].join("");
}

function buildBusinessCell(row: BillingReconciliationRow) {
  const secondary = row.rowType === "unmatched" ? row.stripeSubscriptionId : null;
  return `
    <div class="business">${escapeHtml(row.businessName)}</div>
    ${secondary ? `<div class="detail">${escapeHtml(secondary)}</div>` : ""}
  `;
}

function buildWarningsHtml(report: BillingReconciliationReport, currency: string) {
  const warnings = report.summary.warnings || [];
  if (warnings.length === 0) return "";

  const items = warnings.map((warning) => (
    warning.type === "invoice_total_mismatch"
      ? `${warning.invoiceNumber}: Stripe collected ${formatReconciliationAmount(warning.paidAmount ?? 0, currency)}, report lines total ${formatReconciliationAmount(warning.reportedAmount ?? 0, currency)}`
      : `${warning.invoiceNumber}: ${formatReconciliationAmount(warning.amount ?? 0, currency)} could not be matched to a business`
  ));

  return `
    <div class="warningBox">
      <div class="warningTitle">${warnings.length} item${warnings.length === 1 ? "" : "s"} need review before closing this period</div>
      ${items.map((item) => `<div>${escapeHtml(item)}</div>`).join("")}
    </div>
  `;
}

function buildOutstandingHtml(report: BillingReconciliationReport, reportLabel: string, currency: string) {
  const rows = report.outstandingRows || [];
  const totals = getReconciliationSummaryTotals(report);
  const bodyHtml = rows.length === 0
    ? `<tr><td colspan="9" class="empty">No unpaid invoices for ${escapeHtml(reportLabel)}.</td></tr>`
    : rows.map((row) => {
      const invoiceStatusLabel = `${BILLING_RECONCILIATION_INVOICE_STATUS_LABELS[row.invoiceStatus] || row.invoiceStatus}${row.attemptCount > 0 ? ` · ${row.attemptCount} tries` : ""}`;
      return `
        <tr>
          <td class="colBusiness"><div class="business">${escapeHtml(row.businessName)}</div></td>
          <td class="nowrap">${buildPlanBadge(row.planName)}</td>
          <td class="nowrap">${buildStatusBadge(getReconciliationStatusLabel(row.subscriptionStatus), getReconciliationStatusTone(row.subscriptionStatus))}</td>
          <td class="nowrap">${buildStatusBadge(invoiceStatusLabel, row.invoiceStatus === "open" ? "warning" : "cancelling")}</td>
          <td>${escapeHtml(formatBillingPeriod(row.billingPeriodStart, row.billingPeriodEnd))}</td>
          <td>${escapeHtml(formatDate(row.createdAt))}</td>
          <td>${escapeHtml(formatDate(row.nextPaymentAttemptAt))}</td>
          <td class="invoice">${buildDocumentHtml(row.invoiceNumber, row.billingDocumentUrl)}</td>
          <td class="amount">${escapeHtml(formatReconciliationAmount(row.amountRemaining, row.currency))}</td>
        </tr>
      `;
    }).join("");

  return `
    <div>
      <div class="sectionTitle">Outstanding / unpaid${rows.length > 0 ? ` · ${totals.outstandingCount} invoice${totals.outstandingCount === 1 ? "" : "s"} · ${escapeHtml(formatReconciliationAmount(totals.outstanding, currency))} due` : ""}</div>
      <div class="sectionSubtitle">Open invoices Stripe has not collected yet. These are not included in the totals above.</div>
      <div class="tableWrap">
        <table>
          <thead>
            <tr>
              <th class="colBusiness">Business Name</th>
              <th>Plan</th>
              <th>Subscription</th>
              <th>Invoice Status</th>
              <th>Billing Period</th>
              <th>Created</th>
              <th>Next Retry</th>
              <th>Invoice</th>
              <th class="colAmountHead">Amount Due</th>
            </tr>
          </thead>
          <tbody>
            ${bodyHtml}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function getReportLabel(report: BillingReconciliationReport) {
  return report.periodLabel || report.monthLabel;
}

function buildPlanBadge(planName: string, tinted = false) {
  return `
    <span class="${tinted ? "planPill" : "badge"}">
      ${escapeHtml(planName)}
    </span>
  `;
}

function buildPlanBreakdownHtml(report: BillingReconciliationReport, currency: string) {
  if (report.summary.planBreakdown.length === 0) {
    return `<div style="font-size:14px;color:#737373;">No charges</div>`;
  }

  return report.summary.planBreakdown.map((entry) => `
    <div class="planMetric">
      <div class="planMetricTop">
        <span class="planCount">${escapeHtml(String(entry.count))}</span>
        <span class="planAmount">${escapeHtml(formatReconciliationPlanBreakdownLabel(entry, currency))}</span>
      </div>
      ${buildPlanBadge(entry.planName, true)}
    </div>
  `).join("");
}

export function buildBillingReconciliationBodyHtml(report: BillingReconciliationReport) {
  const primaryCurrency = report.rows[0]?.currency || report.outstandingRows?.[0]?.currency || "USD";
  const subscriptionRows = report.rows.filter(isBusinessReconciliationRow);
  const agencyRows = report.rows.filter((row) => row.rowType === "agency_plan" || row.rowType === "agency_add_on");
  const planBreakdownHtml = buildPlanBreakdownHtml(report, primaryCurrency);
  const reportLabel = getReportLabel(report);
  const totals = getReconciliationSummaryTotals(report);
  const amountColumns: AmountColumnVisibility = {
    showDiscount: report.rows.some((row) => (row.discountAmount ?? 0) > 0),
    showRefunds: report.rows.some((row) => (row.refundedAmount ?? 0) > 0),
  };
  const amountColumnCount = 3 + (amountColumns.showDiscount ? 1 : 0) + (amountColumns.showRefunds ? 2 : 0);
  const amountHeadsHtml = buildAmountHeads(amountColumns);

  const subscriptionRowsHtml = subscriptionRows.length === 0
    ? `<tr><td colspan="${7 + amountColumnCount}" class="empty">No business charges were found for ${escapeHtml(reportLabel)}.</td></tr>`
    : subscriptionRows.map((row) => `
        <tr>
          <td class="colBusiness">${buildBusinessCell(row)}</td>
          <td>
            ${buildPlanBadge(row.planName)}
            ${row.detailLabel && row.detailLabel !== "Recurring subscription"
              ? `<div class="planDetail">${escapeHtml(row.detailLabel)}</div>`
              : ""}
          </td>
          <td class="nowrap">${buildRowStatusBadge(row)}</td>
          <td>${escapeHtml(formatBillingPeriod(row.billingPeriodStart, row.billingPeriodEnd))}</td>
          <td>${escapeHtml(formatDate(row.lastBilledAt))}</td>
          <td>${escapeHtml(formatDate(row.nextBillingAt))}</td>
          <td class="invoice">${buildBillingDocumentCell(row)}</td>
          ${buildAmountCells(row, amountColumns)}
        </tr>
      `).join("");

  const agencyRowsHtml = agencyRows.map((row) => `
      <tr>
        <td class="colBusiness"><div class="business">${escapeHtml(row.planName)}</div></td>
        <td class="nowrap">${buildRowStatusBadge(row)}</td>
        <td>${escapeHtml(row.detailLabel || (row.rowType === "agency_plan" ? "Agency-wide plan" : "-"))}</td>
        <td>${escapeHtml(formatDate(row.lastBilledAt))}</td>
        <td class="invoice">${buildBillingDocumentCell(row)}</td>
        ${buildAmountCells(row, amountColumns)}
      </tr>
    `).join("");

  const totalChargedDetail = [
    `${formatReconciliationAmount(totals.subtotal, primaryCurrency)} subtotal`,
    totals.discount > 0 ? `${formatNegativeAmount(totals.discount, primaryCurrency)} discounts` : "",
    `${formatReconciliationAmount(totals.tax, primaryCurrency)} tax`,
  ].filter(Boolean).join(" · ");

  return `
    <div class="page">
      <div class="reportHeader">
        <div class="headerTitleWrap">
          <div class="headerTitleGroup">
            <span class="receiptIcon">#</span>
            <div class="headerTitle">${escapeHtml(reportLabel)} Billing Report</div>
          </div>
          <span class="agencyBadge">${escapeHtml(report.agencyName)}</span>
        </div>
      </div>

      <div class="summaryStats">
        <div class="summaryCard">
          <div class="summaryLabel">Total charged</div>
          <div class="summaryValue">${escapeHtml(formatReconciliationAmount(totals.totalCharged, primaryCurrency))}</div>
          <div class="summarySubtext">${escapeHtml(totalChargedDetail)}</div>
        </div>
        <div class="summaryCard">
          <div class="summaryLabel">Refunds</div>
          <div class="summaryValue">${escapeHtml(formatNegativeAmount(totals.refunded, primaryCurrency))}</div>
          <div class="summarySubtext">Refunded against charges in this period</div>
        </div>
        <div class="summaryCard">
          <div class="summaryLabel">Net collected</div>
          <div class="summaryValue">${escapeHtml(formatReconciliationAmount(totals.netCollected, primaryCurrency))}</div>
          <div class="summarySubtext">${report.summary.totalRows} charge${report.summary.totalRows === 1 ? "" : "s"} included in this reconciliation</div>
        </div>
      </div>

      <div class="summaryCard">
        <div class="summaryLabel">Plans billed</div>
        <div class="planGrid planGrid--wide">${planBreakdownHtml}</div>
      </div>

      ${buildWarningsHtml(report, primaryCurrency)}

      <div>
        <div class="sectionTitle">Business charges</div>
        <div class="tableWrap">
          <table>
            <thead>
              <tr>
                <th class="colBusiness">Business Name</th>
                <th>Plan</th>
                <th>Status</th>
                <th>Billing Period</th>
                <th>Paid On</th>
                <th>Next Billing</th>
                <th>Invoice</th>
                ${amountHeadsHtml}
              </tr>
            </thead>
            <tbody>
              ${subscriptionRowsHtml}
            </tbody>
          </table>
        </div>
      </div>

      ${agencyRows.length > 0 ? `
        <div>
          <div class="sectionTitle">Agency-level billing</div>
          <div class="tableWrap">
            <table>
              <thead>
                <tr>
                  <th class="colBusiness">Item</th>
                  <th>Status</th>
                  <th class="colDetails">Details</th>
                  <th>Paid On</th>
                  <th>Invoice/Receipt</th>
                  ${amountHeadsHtml}
                </tr>
              </thead>
              <tbody>
                ${agencyRowsHtml}
              </tbody>
            </table>
          </div>
        </div>
      ` : ""}

      <div class="sectionDivider"></div>

      ${buildOutstandingHtml(report, reportLabel, primaryCurrency)}
    </div>
  `;
}
