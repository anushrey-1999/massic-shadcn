"use client"

import { cn } from "@/lib/utils"
import { Plus, Minus } from "lucide-react"

interface StatsBadgeProps {
  value?: number | null
  comparisonDates?: string
  className?: string
  valueClassName?: string
  showIcon?: boolean
  variant?: "pill" | "plain" | "small" | "big"
  unit?: "%" | "pp"
  label?: string
}

function formatValue(value: number, unit: "%" | "pp", label?: string): React.ReactNode {
  if (label) return label
  if (!Number.isFinite(value)) return <span className="inline-flex items-center"><span className="text-[1.4em] leading-none">∞</span>%</span>
  return `${Math.abs(value)}${unit === "pp" ? " pp" : "%"}`
}

export function StatsBadge({ value, className, valueClassName, showIcon = true, variant = "pill", unit = "%", label, comparisonDates }: StatsBadgeProps) {
  if (value == null) return null
  const title = comparisonDates ? `Compared with ${comparisonDates}` : undefined

  const isPositive = value > 0
  const isNegative = value < 0
  const isNeutral = value === 0

  if (variant === "plain" || variant === "small" || variant === "big") {
    const iconColor = isPositive
      ? "text-emerald-600"
      : isNegative
        ? "text-red-600"
        : "text-general-muted-foreground"

    const wrapperClassName =
      variant === "small"
        ? "inline-flex items-center text-[8px] font-medium text-muted-foreground leading-none"
        : variant === "big"
          ? "inline-flex items-center text-[13px] font-medium text-muted-foreground leading-none"
          : "inline-flex items-center text-[11px] font-medium text-muted-foreground leading-none"

    const iconSizeClassName = "h-2.5 w-2.5"

    return (
      <span
        title={title}
        className={cn(
          wrapperClassName,
          className
        )}
      >
        {showIcon && !label && !isNeutral &&
          (isPositive ? (
            <Plus className={cn(iconSizeClassName, "mr-0.5 self-center stroke-2", iconColor)} />
          ) : (
            <Minus className={cn(iconSizeClassName, "mr-0.5 self-center", iconColor)} />
          ))}
        <span
          className={cn(
            "font-medium leading-none",
            isPositive
              ? "text-green-600"
              : isNegative
                ? "text-red-600"
                : "text-general-muted-foreground",
            valueClassName
          )}
        >
          {formatValue(value, unit, label)}
        </span>
      </span>
    )
  }

  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-baseline text-general-muted-foreground text-xs leading-none",
        className
      )}
    >
      {showIcon && !label && !isNeutral &&
        (isPositive ? (
          <Plus className="mr-0.5 h-2.5 w-2.5 self-baseline text-green-600" />
        ) : (
          <Minus className="mr-0.5 h-2.5 w-2.5 self-baseline text-red-600" />
        ))}
      <span
        className={cn(
          "font-medium leading-none",
          isPositive
            ? "text-green-600"
            : isNegative
              ? "text-red-600"
              : "text-general-muted-foreground",
          valueClassName
        )}
      >
        {formatValue(value, unit, label)}
      </span>
    </span>
  )
}

interface TrendBadgeProps {
  label: string
  variant?: "critical" | "positive" | "default"
  className?: string
}

export function TrendBadge({ label, variant = "default", className }: TrendBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded text-xs font-medium leading-none",
        variant === "critical" && " text-red-600",
        variant === "positive" && "bg-green-100 text-green-600",
        variant === "default" && "bg-gray-100 text-gray-600",
        className
      )}
    >
      {label}
    </span>
  )
}
