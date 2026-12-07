"use client";

import { Loader2, Sparkles, TextSelect, X } from "lucide-react";
import { AgentChatFeedback } from "@/components/massic-agent/agent-chat-feedback";
import { AgentChatThread } from "@/components/massic-agent/agent-chat-thread";
import { AgentComposer } from "@/components/massic-agent/agent-composer";
import { errorMessage } from "@/components/massic-agent/agent-api";
import type { WidgetPart } from "@/components/massic-agent/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCopydesk } from "./copydesk-context";
import { CopydeskVersionCard } from "./copydesk-version-card";
import { COPYDESK_RESOURCE } from "./use-copydesk-chat";

const EXAMPLES = [
  "Make the hero shorter and more direct",
  "Rewrite the FAQ answers in a friendlier tone",
  "Tighten the copy across the page",
];

function renderWidget(part: WidgetPart) {
  if (part.widget !== "document" || part.resource.type !== COPYDESK_RESOURCE) return null;
  return <CopydeskVersionCard version={part.version} />;
}

export function CopydeskPanel({ className }: { className?: string }) {
  const { chat, closePanel, pin, clearPin, notice, focusTick, page, send } = useCopydesk();
  const streaming = Boolean(chat.runningKey);
  const loadingMessages = !!chat.conversation && chat.history.messages.isLoading && !chat.messages.length;
  const blockedReason = page?.blockedReason ?? (page?.pageVersion === undefined ? "This page has no saved version to edit." : null);
  const blocked = Boolean(blockedReason) || loadingMessages || chat.history.messages.isError || !chat.knownThread || !!chat.recovery;

  return (
    <section aria-label="Edit with Massic" className={cn("flex h-full min-h-0 min-w-0 flex-col bg-background", className)}>
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-general-border pr-2 pl-4">
        <h2 className="flex min-w-0 items-center gap-2 text-sm font-medium text-general-foreground">
          <Sparkles aria-hidden className="size-4 shrink-0" />
          Edit with Massic
        </h2>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Close editor" onClick={closePanel}>
          <X aria-hidden className="size-4" />
        </Button>
      </header>
      <div className="relative flex min-h-0 flex-1 flex-col">
        {loadingMessages ? (
          <div role="status" className="flex flex-1 items-center justify-center gap-2 text-sm text-general-muted-foreground">
            <Loader2 aria-hidden className="size-4 animate-spin" />
            Loading chat…
          </div>
        ) : chat.history.messages.isError ? (
          <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-sm text-destructive">{errorMessage(chat.history.messages.error)}</p>
            <Button variant="outline" size="sm" onClick={() => void chat.history.messages.refetch()}>
              Reload conversation
            </Button>
          </div>
        ) : chat.messages.length ? (
          <AgentChatThread
            key={chat.presentationKey}
            messages={chat.messages}
            streaming={streaming}
            activeResource={null}
            onOpenPlan={() => {}}
            onOpenCitations={() => {}}
            hasMore={chat.history.messages.hasNextPage}
            loadingMore={chat.history.messages.isFetchingNextPage}
            onLoadMore={() => void chat.history.messages.fetchNextPage()}
            renderWidget={renderWidget}
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
            <div className="space-y-1">
              <p className="text-sm font-medium text-general-foreground">What should change on this page?</p>
              <p className="mx-auto max-w-xs text-sm text-general-muted-foreground">
                Describe an edit, or select text on the page and choose Refine.
              </p>
            </div>
            <div className="flex w-full max-w-xs flex-col gap-2">
              {EXAMPLES.map((example) => (
                <Button
                  key={example}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={blocked}
                  className="h-auto justify-start py-2 text-left font-normal whitespace-normal"
                  onClick={() => chat.updateDraft({ input: example })}
                >
                  {example}
                </Button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="shrink-0 border-t border-general-border">
        <div className="mx-auto w-full max-w-3xl space-y-2 px-4 py-3 sm:px-6">
          {blockedReason && <p role="status" className="text-xs text-general-muted-foreground">{blockedReason}</p>}
          {notice && <p role="status" className="text-xs text-general-muted-foreground">{notice}</p>}
          <AgentChatFeedback chat={chat} />
          <AgentComposer
            value={chat.draft.input}
            onChange={(input) => chat.updateDraft({ input })}
            onSend={send}
            onStop={() => void chat.stop()}
            streaming={streaming}
            stopping={chat.stopping}
            disabled={blocked}
            focusKey={`${chat.presentationKey}:${focusTick}`}
            placeholder={pin ? "How should this text change?" : "Describe the change you want"}
            label="Message"
            hideKeyboardHint
            context={pin && (
              <div className="flex items-start gap-2 border-b border-general-border bg-general-primary-foreground px-3 py-2">
                <TextSelect aria-hidden className="mt-0.5 size-3.5 shrink-0 text-general-muted-foreground" />
                <p className="line-clamp-2 min-w-0 flex-1 text-xs text-general-secondary-foreground">
                  <span className="sr-only">Selected text: </span>
                  {pin.excerpt}
                </p>
                <button
                  type="button"
                  aria-label="Remove selected text"
                  className="cursor-pointer rounded-sm text-general-muted-foreground transition-colors hover:text-general-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={clearPin}
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              </div>
            )}
          />
        </div>
      </div>
    </section>
  );
}
