"use client";

import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useCopydesk } from "./copydesk-context";

export function HelpMeWriteButton() {
  const { open, openPanel, page } = useCopydesk();
  const reason = page?.blockedReason ?? null;
  const button = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={Boolean(reason)}
      aria-pressed={open}
      className={cn(
        "border-general-primary/25 bg-emerald-50/80 text-general-primary shadow-none hover:bg-emerald-100/70 hover:text-general-primary",
        open && "border-general-primary/40 bg-emerald-100/80",
      )}
      onClick={() => openPanel()}
    >
      <Sparkles aria-hidden className="size-4 text-general-primary" />
      Help me write
    </Button>
  );
  if (!reason) return button;
  return (
    <Tooltip>
      {/* A disabled button fires no pointer events, so the tooltip hangs off a wrapper. */}
      <TooltipTrigger asChild>
        <span tabIndex={0} className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{button}</span>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{reason}</TooltipContent>
    </Tooltip>
  );
}
