import { format, isValid, parseISO } from "date-fns"

export type AnalyticsComparisonMode = "previous_period" | "year_over_year"

// Null represents missing history. Undefined represents an inapplicable percentage.
export function getAnalyticsChange(
  current: number | null,
  previous: number | null,
  { percentagePoints = false, decimals = 0 } = {},
): number | null | undefined {
  if (previous === null) return null
  if (current === null || (!percentagePoints && previous === 0)) return undefined

  const difference = current - previous
  const change = (percentagePoints ? difference : difference / previous) * 100
  if (!Number.isFinite(change)) return undefined
  const rounded = Math.round(Math.abs(change) * 10 ** decimals) / 10 ** decimals
  return rounded === 0 ? 0 : Math.sign(change) * rounded
}

export function formatComparisonDates(range?: { previousStart: string; previousEnd: string }) {
  if (!range?.previousStart || !range.previousEnd) return undefined
  const startDate = parseISO(range.previousStart)
  const endDate = parseISO(range.previousEnd)
  if (!isValid(startDate) || !isValid(endDate)) return undefined
  const start = format(startDate, "MMM d, yyyy")
  const end = format(endDate, "MMM d, yyyy")
  return start === end ? start : `${start} – ${end}`
}
