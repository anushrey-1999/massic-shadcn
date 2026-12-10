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

export interface WorkspaceSidePanel {
  id: string;
  title: string;
  description: string;
  resizeLabel?: string;
  content: ReactNode;
  onClose: () => void;
}

/** The page preview, with the copydesk chat or an optional side panel beside it on a resizable split (a sheet on small screens). */
export function CopydeskWorkspace({
  children,
  sidePanel = null,
}: {
  children: ReactNode;
  sidePanel?: WorkspaceSidePanel | null;
}) {
  const { open, closePanel } = useCopydesk();
  const isMobile = useIsMobile();
  const activePanel: WorkspaceSidePanel | null = open
    ? {
        id: "copydesk-chat",
        title: "Edit with Massic",
        description: "Describe a change to this page, or refine selected text.",
        resizeLabel: "Resize editor",
        content: (
          <CopydeskPanel className="animate-in fade-in-0 slide-in-from-right-2 duration-200 motion-reduce:animate-none" />
        ),
        onClose: closePanel,
      }
    : sidePanel;

  if (isMobile) {
    return (
      <>
        <div className="min-h-0 flex-1">{children}</div>
        <CopydeskRefine />
        <Sheet open={Boolean(activePanel)} onOpenChange={(next) => { if (!next) activePanel?.onClose(); }}>
          <SheetContent side="right" showClose={false} className="w-full gap-0 p-0 sm:max-w-md">
            <SheetTitle className="sr-only">{activePanel?.title ?? "Panel"}</SheetTitle>
            <SheetDescription className="sr-only">{activePanel?.description ?? ""}</SheetDescription>
            {activePanel?.content}
          </SheetContent>
        </Sheet>
      </>
    );
  }

  return (
    <>
      <ResizablePanelGroup direction="horizontal" autoSaveId="copydesk-split" className="min-h-0 flex-1">
        <ResizablePanel id="copydesk-preview" order={1} defaultSize={activePanel ? 62 : 100} minSize={40} className="min-w-0">
          {children}
        </ResizablePanel>
        {activePanel && (
          <>
            <ResizableHandle withHandle aria-label={activePanel.resizeLabel ?? "Resize side panel"} />
            <ResizablePanel id={activePanel.id} order={2} defaultSize={38} minSize={26} maxSize={60} className="min-w-0">
              {activePanel.content}
            </ResizablePanel>
          </>
        )}
      </ResizablePanelGroup>
      <CopydeskRefine />
    </>
  );
}
