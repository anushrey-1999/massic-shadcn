"use client"

import { useState, type ReactNode } from "react"
import { Copy, Download, FileJson } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { downloadJson } from "@/lib/page-recommendations"
import { cn } from "@/lib/utils"

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "warning" }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-[4px] border border-general-border bg-general-secondary px-2 text-xs font-medium",
        tone === "warning" ? "text-amber-600" : "text-general-secondary-foreground"
      )}
    >
      {children}
    </span>
  )
}

/** "View JSON" opens the raw data with copy and download; "Download" saves it directly. */
export function JsonActions({
  data,
  fileName,
  title,
  description,
}: {
  data: unknown
  fileName: string
  title: string
  description?: string
}) {
  const [open, setOpen] = useState(false)
  const text = open ? JSON.stringify(data, null, 2) : ""
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2))
      toast.success("JSON copied")
    } catch {
      toast.error("Could not copy. Use Download instead.")
    }
  }
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setOpen(true)}>
        <FileJson strokeWidth={1.5} />
        View JSON
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5"
        onClick={() => downloadJson(data, fileName)}
        aria-label={`Download ${fileName}`}
      >
        <Download strokeWidth={1.5} />
        Download
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[85vh] flex-col gap-4 sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description ?? "Exactly what the API returned."}</DialogDescription>
          </DialogHeader>
          <pre className="min-h-0 flex-1 overflow-auto rounded-md border border-general-border bg-general-secondary p-3 font-mono text-xs leading-relaxed text-general-foreground">
            {text}
          </pre>
          <DialogFooter className="flex-row justify-end gap-2">
            <Button variant="outline" size="icon" onClick={copy} aria-label="Copy JSON" title="Copy JSON">
              <Copy strokeWidth={1.5} />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => downloadJson(data, fileName)}
              aria-label={`Download ${fileName}`}
              title="Download JSON"
            >
              <Download strokeWidth={1.5} />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
