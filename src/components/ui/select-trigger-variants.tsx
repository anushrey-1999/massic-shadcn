import { cva } from "class-variance-authority"
import { ChevronDownIcon } from "lucide-react"

// Shared trigger styling for custom select-like controls.
// Mirrors the stock shadcn (Vega) SelectTrigger so custom pickers match it.
export const selectTriggerVariants = cva(
  "flex w-fit items-center justify-between gap-1.5 rounded-(--massic-radius-surface) border border-input bg-transparent pr-2 pl-2.5 text-sm shadow-xs transition-[color,border-color,box-shadow] outline-none massic-field-focus disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive data-placeholder:text-muted-foreground dark:bg-input/30 dark:hover:bg-input/50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      layout: {
        singleLine: "h-9 py-2 whitespace-nowrap",
        multiLine: "h-auto min-h-9 py-2 whitespace-normal",
      },
    },
    defaultVariants: {
      layout: "singleLine",
    },
  }
)

export function SelectChevron() {
  return (
    <ChevronDownIcon
      className="pointer-events-none size-4 shrink-0 text-muted-foreground"
      aria-hidden
    />
  )
}
