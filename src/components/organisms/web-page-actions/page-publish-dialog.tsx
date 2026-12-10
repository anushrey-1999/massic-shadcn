"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Copy, FileCode, FileText, Globe, Loader2 } from "lucide-react";
import { Typography } from "@/components/ui/typography";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** `attention` counts what must be fixed before publishing, shown as a badge on the button. */
export function PagePublishActionsButton({ onClick, disabled, attention, attentionLabel }: {
  onClick: () => void;
  disabled?: boolean;
  attention?: number;
  attentionLabel?: string;
}) {
  return (
    <Button className="gap-2" type="button" onClick={onClick} disabled={disabled}>
      <Globe className="h-4 w-4" />Actions
      {!!attention && (
        <span aria-label={attentionLabel} title={attentionLabel}
          className="-mr-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-semibold leading-none text-amber-950">
          {attention}
        </span>
      )}
    </Button>
  );
}

export function PageCopyMenu({ onCopyHtml, onCopyText, busy }: {
  onCopyHtml: () => void;
  onCopyText: () => void;
  busy?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<number | null>(null);

  const cancelClose = () => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setOpen(false), 150);
  };

  useEffect(() => () => cancelClose(), []);

  return (
    <DropdownMenu modal={false} open={open} onOpenChange={(next) => {
      cancelClose();
      setOpen(next);
    }}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Copy page"
          disabled={busy}
          onMouseEnter={() => {
            if (busy) return;
            cancelClose();
            setOpen(true);
          }}
          onMouseLeave={scheduleClose}
        >
          {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Copy aria-hidden className="size-4" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={6}
        onMouseEnter={cancelClose}
        onMouseLeave={scheduleClose}
      >
        <DropdownMenuItem className="cursor-pointer gap-2" disabled={busy} onSelect={onCopyHtml}>
          <FileCode aria-hidden className="size-4 text-general-muted-foreground" />
          Copy HTML
        </DropdownMenuItem>
        <DropdownMenuItem className="cursor-pointer gap-2" disabled={busy} onSelect={onCopyText}>
          <FileText aria-hidden className="size-4 text-general-muted-foreground" />
          Copy Text
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function PageCopyButtons({ onCopyHtml, onCopyText, busy }: {
  onCopyHtml: () => void;
  onCopyText: () => void;
  busy?: boolean;
}) {
  return (
    <>
      <div className="h-5 w-px bg-border" />
      <Tooltip>
        <TooltipTrigger asChild><Button type="button" variant="outline" size="icon" className="h-[34px] w-[34px]" aria-label="Copy HTML" disabled={busy} onClick={onCopyHtml}><FileCode className="h-4 w-4" /></Button></TooltipTrigger>
        <TooltipContent>Copy HTML</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild><Button type="button" variant="outline" size="icon" className="h-[34px] w-[34px]" aria-label="Copy Text" disabled={busy} onClick={onCopyText}><FileText className="h-4 w-4" /></Button></TooltipTrigger>
        <TooltipContent>Copy Text</TooltipContent>
      </Tooltip>
    </>
  );
}

export function PagePublishDialog({ open, onOpenChange, contentLabel, busy, children }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contentLabel: string;
  busy?: boolean;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={!busy} className="flex max-h-[85dvh] flex-col overflow-hidden sm:max-w-[560px]">
        <DialogHeader className="shrink-0">
          <DialogTitle>Publish to CMS</DialogTitle>
          <DialogDescription>{`Choose what to do with this ${contentLabel}.`}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function PagePublishDialogBody({ children }: { children: ReactNode }) {
  return <div className="min-h-0 flex-1 overflow-y-auto pr-1">{children}</div>;
}

export function PagePublishDialogFooter({ children }: { children?: ReactNode }) {
  return <DialogFooter className="shrink-0 border-t border-border/60 pt-4 gap-2 sm:gap-2">{children}</DialogFooter>;
}

export function PagePublishTabs() {
  return (
    <TabsList className="h-7 shrink-0 rounded-sm">
      <TabsTrigger value="details" className="text-xs px-2.5 h-6 rounded-sm">Details</TabsTrigger>
      <TabsTrigger value="images" className="text-xs px-2.5 h-6 rounded-sm">Images</TabsTrigger>
    </TabsList>
  );
}

export function PagePublishLoading() {
  return (
    <div className="flex min-h-[220px] items-center justify-center rounded-md bg-background p-6">
      <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading publishing settings...
      </div>
    </div>
  );
}

export function PagePublishConnect({
  onConnect,
  message = "No publishing channel connected.",
  actionLabel = "Connect a channel",
}: {
  onConnect: () => void;
  message?: string;
  actionLabel?: string;
}) {
  return (
    <div className="rounded-lg bg-background p-4 space-y-3">
      <Typography className="text-sm">{message}</Typography>
      <Button onClick={onConnect}>{actionLabel}</Button>
    </div>
  );
}
