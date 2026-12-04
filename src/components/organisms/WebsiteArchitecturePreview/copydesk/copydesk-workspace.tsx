"use client";

import type { ReactNode } from "react";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { useCopydesk } from "./copydesk-context";
import { CopydeskPanel } from "./copydesk-panel";
import { RefineButton } from "./refine-button";
import { useCopydeskSelection } from "./use-copydesk-selection";

function CopydeskRefine() {
  const { previewRef, fieldTags, openPanel } = useCopydesk();
  const { floater, dismiss } = useCopydeskSelection(previewRef, fieldTags.enabled);
  if (!floater) return null;
  return (
    <RefineButton
      floater={floater}
      onRefine={() => {
        openPanel(floater.captured);
        dismiss();
      }}
    />
  );
}

/** The page preview, with the copydesk chat beside it on a resizable split (a sheet on small screens). */
export function CopydeskWorkspace({ children }: { children: ReactNode }) {
  const { open, closePanel } = useCopydesk();
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <>
        <div className="min-h-0 flex-1">{children}</div>
        <CopydeskRefine />
        <Sheet open={open} onOpenChange={(next) => { if (!next) closePanel(); }}>
          <SheetContent side="right" showClose={false} className="w-full gap-0 p-0 sm:max-w-md">
            <SheetTitle className="sr-only">Edit with Massic</SheetTitle>
            <SheetDescription className="sr-only">Describe a change to this page, or refine selected text.</SheetDescription>
            <CopydeskPanel />
          </SheetContent>
        </Sheet>
      </>
    );
  }

  return (
    <>
      <ResizablePanelGroup direction="horizontal" autoSaveId="copydesk-split" className="min-h-0 flex-1">
        <ResizablePanel id="copydesk-preview" order={1} defaultSize={open ? 62 : 100} minSize={40} className="min-w-0">
          {children}
        </ResizablePanel>
        {open && (
          <>
            <ResizableHandle withHandle aria-label="Resize editor" />
            <ResizablePanel id="copydesk-chat" order={2} defaultSize={38} minSize={26} maxSize={60} className="min-w-0">
              <CopydeskPanel className="animate-in fade-in-0 slide-in-from-right-2 duration-200 motion-reduce:animate-none" />
            </ResizablePanel>
          </>
        )}
      </ResizablePanelGroup>
      <CopydeskRefine />
    </>
  );
}
