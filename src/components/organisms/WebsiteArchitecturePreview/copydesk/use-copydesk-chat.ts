"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { buildChatRequest } from "@/components/massic-agent/agent-model";
import { useAgentChat } from "@/components/massic-agent/use-agent-chat";
import type { AgentMessage, PageSelection, PageVersion, WidgetPart } from "@/components/massic-agent/types";
import { architectureContentKey } from "@/hooks/use-website-architecture-content";

export const COPYDESK_AGENT = "website_architecture.copydesk";
export const COPYDESK_RESOURCE = "website_architecture_content";

/** The saved version a copydesk turn reports through its `document` widget for this page. */
export function pageVersionPart(parts: WidgetPart[] | undefined, pageId: string) {
  return parts?.find(
    (part): part is Extract<WidgetPart, { widget: "document" }> =>
      part.widget === "document" && part.resource.type === COPYDESK_RESOURCE && String(part.resource.id) === pageId,
  );
}

/**
 * The copydesk conversation for one page. The thread lives in memory only, so a reload starts a new chat.
 * `selection` is read when a message is sent, so the pin travels with that turn only.
 */
export function useCopydeskChat({
  businessId,
  pageId,
  selection,
  onVersion,
}: {
  businessId: string;
  pageId: string;
  selection: () => PageSelection | null;
  onVersion: (version: PageVersion | undefined) => void;
}) {
  const queryClient = useQueryClient();
  const [threadId, setThreadId] = useState<string | null>(null);

  return useAgentChat(businessId, {
    agentId: COPYDESK_AGENT,
    tag: COPYDESK_AGENT,
    threadId,
    onThreadChange: (thread) => setThreadId(thread),
    buildRequest: (message) => {
      const pinned = selection();
      return buildChatRequest({
        agentId: COPYDESK_AGENT,
        threadId,
        message,
        pageView: {
          resource: { type: COPYDESK_RESOURCE, id: pageId },
          ...(pinned ? { selection: pinned } : {}),
        },
      });
    },
    onTurnEnd: (message: AgentMessage) => {
      const part = pageVersionPart(message.widgetParts, pageId);
      if (part) onVersion(part.version);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: architectureContentKey(businessId, pageId), exact: true }),
  });
}
