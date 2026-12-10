"use client";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { create } from "zustand";
import {
  AgentAPIError,
  agentKeys,
  cancelTurn,
  errorMessage,
  startChatStream,
  streamErrorMessage,
} from "./agent-api";
import { parseAgentStream } from "./agent-sse";
import { reduceAgentEvent } from "./agent-stream-state";
import { createStreamPublisher } from "./stream-publisher";
import type { AgentAttachment } from "./agent-uploads";
import type {
  AgentConversation,
  AgentCreditsResponse,
  AgentMessage,
  AgentThreadTag,
  ChatRequest,
} from "./types";
import type { ChatDraft } from "./use-agent-chat";

export type AgentRunStatus = "running" | "settled" | "interrupted";
export type AgentRunRecovery = {
  key: string;
  thread?: string;
  turn?: string;
  message: string;
  fileIds: string[];
  startedAt: number;
};
export type AgentRun = {
  id: string;
  business: string;
  slot: string;
  tag: AgentThreadTag;
  /** Draft key until `thread_meta`, then the thread id. */
  key: string;
  presentationKey: string;
  thread?: string;
  turn?: string;
  conversation?: AgentConversation;
  messages: AgentMessage[];
  status: AgentRunStatus;
  stopping: boolean;
  error: string | null;
  creditWarning: boolean;
  recovery: AgentRunRecovery | null;
};
/** Page callbacks; only the mounted page's set is called, never a stale closure. */
export type AgentRunListener = {
  onKeyChange: (oldKey: string, newKey: string) => void;
  onTurnEnd: (message: AgentMessage, thread: string) => void;
  onSettled: () => Promise<void>;
  onRejected: (key: string, draft: ChatDraft) => void;
};
export type StartAgentRun = {
  business: string;
  slot: string;
  tag: AgentThreadTag;
  key: string;
  presentationKey: string;
  thread?: string;
  title?: string;
  request: ChatRequest;
  attachments: AgentAttachment[];
  restoreDraft: ChatDraft;
  listTags: AgentThreadTag[];
  queryClient: QueryClient;
  /** Extra queries the surface refreshes when a turn ends, mounted or not. */
  settleKeys?: (message: AgentMessage) => QueryKey[];
};
type RunControl = {
  controller: AbortController;
  stopRequested: boolean;
  cancelSent: boolean;
};

/**
 * Agent turns live here instead of in page components: infer cancels a turn when
 * its SSE connection closes, so the fetch must outlive in-app navigation.
 */
export const useAgentRunStore = create<{ runs: Record<string, AgentRun> }>(
  () => ({ runs: {} }),
);
const controls = new Map<string, RunControl>();
const listeners = new Map<string, AgentRunListener>();

export const agentRunSlotKey = (business: string, slot: string) =>
  `${business}:${slot}`;
const runAt = (slotKey: string): AgentRun | undefined =>
  useAgentRunStore.getState().runs[slotKey];

function patchRun(
  slotKey: string,
  id: string,
  patch: Partial<AgentRun> | ((run: AgentRun) => Partial<AgentRun>),
) {
  useAgentRunStore.setState((state) => {
    const run = state.runs[slotKey];
    if (!run || run.id !== id) return state;
    const changes = typeof patch === "function" ? patch(run) : patch;
    return { runs: { ...state.runs, [slotKey]: { ...run, ...changes } } };
  });
}
function removeRun(slotKey: string, id: string) {
  useAgentRunStore.setState((state) => {
    if (state.runs[slotKey]?.id !== id) return state;
    const runs = { ...state.runs };
    delete runs[slotKey];
    return { runs };
  });
}

export const getAgentRun = (business: string, slot: string) =>
  runAt(agentRunSlotKey(business, slot));
export const useAgentRun = (business: string, slot: string) =>
  useAgentRunStore((state) => state.runs[agentRunSlotKey(business, slot)]);
export const hasRunningAgentTurn = () =>
  Object.values(useAgentRunStore.getState().runs).some(
    (run) => run.status === "running",
  );

/** Returns the unregister function. A settled run is dropped once its page unmounts; history then owns it. */
export function registerAgentRunListener(
  slotKey: string,
  listener: AgentRunListener,
): () => void {
  listeners.set(slotKey, listener);
  return () => {
    if (listeners.get(slotKey) !== listener) return;
    listeners.delete(slotKey);
    const run = runAt(slotKey);
    if (run?.status === "settled") removeRun(slotKey, run.id);
  };
}

async function requestStop(
  business: string,
  control: RunControl,
  thread?: string,
  turn?: string,
) {
  if (control.cancelSent) return;
  if (!thread || !turn) {
    control.stopRequested = true;
    return;
  }
  control.cancelSent = true;
  try {
    await cancelTurn(business, thread, turn);
  } catch (error) {
    control.cancelSent = false;
    throw error;
  }
}

export async function stopAgentRun(business: string, slot: string) {
  const slotKey = agentRunSlotKey(business, slot);
  const run = runAt(slotKey);
  const control = run && controls.get(run.id);
  if (!run || !control || run.status !== "running" || run.stopping) return;
  patchRun(slotKey, run.id, { stopping: true, error: null });
  try {
    await requestStop(business, control, run.thread, run.turn);
  } catch (error) {
    patchRun(slotKey, run.id, {
      stopping: false,
      error: `Could not stop the response. ${errorMessage(error)}`,
    });
  }
}

export function clearAgentRun(business: string, slot: string) {
  const slotKey = agentRunSlotKey(business, slot);
  const run = runAt(slotKey);
  if (run && run.status !== "running") removeRun(slotKey, run.id);
}
export function clearAgentRunError(business: string, slot: string) {
  const slotKey = agentRunSlotKey(business, slot);
  const run = runAt(slotKey);
  if (run?.error) patchRun(slotKey, run.id, { error: null });
}

/** Sign-out and session expiry: no turn may continue for a signed-out user. */
export function abortAllAgentRuns() {
  for (const control of controls.values()) control.controller.abort();
  controls.clear();
  useAgentRunStore.setState({ runs: {} });
}

export async function startAgentRun(params: StartAgentRun): Promise<void> {
  const { business, request, queryClient } = params;
  const slotKey = agentRunSlotKey(business, params.slot);
  const existing = runAt(slotKey);
  if (existing && existing.status !== "settled") return;
  const id = crypto.randomUUID();
  const control: RunControl = {
    controller: new AbortController(),
    stopRequested: false,
    cancelSent: false,
  };
  controls.set(id, control);
  const now = Date.now();
  let user: AgentMessage = {
    id: `pending:${now}-user`,
    presentationId: `pending:${now}-user`,
    role: "user",
    content: request.message,
    createdAt: now,
    view: request.metadata?.view,
    attachments: params.attachments,
  };
  let assistant: AgentMessage = {
    id: `pending:${now}-assistant`,
    presentationId: `pending:${now}-assistant`,
    role: "assistant",
    content: "",
    createdAt: now + 1,
    activity: [],
  };
  let thread = params.thread;
  let turn: string | undefined;
  useAgentRunStore.setState((state) => ({
    runs: {
      ...state.runs,
      [slotKey]: {
        id,
        business,
        slot: params.slot,
        tag: params.tag,
        key: params.key,
        presentationKey: params.presentationKey,
        thread,
        messages: [user, assistant],
        status: "running",
        stopping: false,
        error: null,
        creditWarning: false,
        recovery: null,
      },
    },
  }));
  const owned = () => runAt(slotKey)?.id === id;
  const currentKey = () => runAt(slotKey)?.key ?? params.key;
  // Publish accumulated text at a bounded cadence without replaying tokens.
  const publisher = createStreamPublisher(() =>
    patchRun(slotKey, id, { messages: [user, assistant] }),
  );
  let terminal = false;
  let rejected = false;
  let interrupted = false;
  let streamStarted = false;
  let creditsInvalidated = false;
  try {
    const body = await startChatStream(
      business,
      request,
      control.controller.signal,
    );
    streamStarted = true;
    for await (const event of parseAgentStream(body)) {
      if (!owned()) break;
      const previous = assistant;
      const previousUser = user;
      if (event.type === "thread_meta") {
        thread = event.thread_id;
        turn = event.turn_id;
        user = { ...user, turnId: event.turn_id, id: `${event.turn_id}-user` };
        const oldKey = currentKey();
        patchRun(slotKey, id, (run) => ({
          thread,
          turn,
          key: event.thread_id,
          conversation: {
            id: event.thread_id,
            title:
              event.title ??
              (event.is_new ? request.message.slice(0, 80) : params.title) ??
              "New chat",
            updatedAt: now,
            tag: run.tag,
          },
        }));
        if (oldKey !== event.thread_id)
          listeners.get(slotKey)?.onKeyChange(oldKey, event.thread_id);
        if (control.stopRequested)
          void requestStop(business, control, thread, turn).catch((error) =>
            patchRun(slotKey, id, {
              error: errorMessage(error),
              stopping: false,
            }),
          );
      }
      if (event.type === "thread_title")
        patchRun(slotKey, id, (run) =>
          !run.conversation || run.conversation.id === event.thread_id
            ? {
                conversation: {
                  id: event.thread_id,
                  title: event.title,
                  updatedAt: now,
                  tag: run.tag,
                },
              }
            : {},
        );
      if (event.type === "error" && (event.depth ?? 0) === 0) {
        rejected = !turn;
        const friendly = streamErrorMessage(event.code, event.message);
        assistant = reduceAgentEvent(assistant, { ...event, message: friendly });
        patchRun(slotKey, id, { error: friendly });
      } else {
        assistant = reduceAgentEvent(assistant, event);
      }
      if (event.type === "turn_end" && (event.depth ?? 0) === 0) {
        terminal = true;
        patchRun(slotKey, id, { creditWarning: event.credit_warning === true });
        const balance = event.credit_balance;
        if (typeof balance === "number" && Number.isFinite(balance)) {
          queryClient.setQueryData<AgentCreditsResponse>(
            agentKeys.credits(business),
            (current) =>
              current ? { ...current, balance_usd: balance } : current,
          );
        }
        creditsInvalidated = true;
        void queryClient.invalidateQueries({
          queryKey: agentKeys.credits(business),
        });
        for (const queryKey of params.settleKeys?.(assistant) ?? [])
          void queryClient.invalidateQueries({ queryKey });
        listeners.get(slotKey)?.onTurnEnd(assistant, currentKey());
      }
      if (assistant !== previous || user !== previousUser) {
        publisher.schedule(
          (!previous.content && !!assistant.content) ||
            ["message_complete", "cancelled", "error", "turn_end"].includes(
              event.type,
            ),
        );
      }
    }
    if (owned() && !terminal && !rejected) {
      throw new Error(
        "The connection ended before the response finished. Your partial response is saved; reload this chat before retrying.",
      );
    }
  } catch (error) {
    if (owned()) {
      rejected = error instanceof AgentAPIError;
      interrupted = !rejected;
      const detail = errorMessage(error);
      assistant = {
        ...assistant,
        status: "error",
        partial: !!assistant.content,
        error: detail,
      };
      patchRun(slotKey, id, { error: detail });
      if (thread && turn)
        await requestStop(business, control, thread, turn).catch(() => {});
    }
  } finally {
    publisher.schedule(true);
    publisher.cancel();
    control.controller.abort();
    controls.delete(id);
  }
  // A run replaced by abortAllAgentRuns has nothing left to settle.
  if (!owned()) return;
  if (streamStarted && !creditsInvalidated)
    void queryClient.invalidateQueries({
      queryKey: agentKeys.credits(business),
    });
  const key = currentKey();
  if (rejected) {
    patchRun(slotKey, id, { messages: [] });
    listeners.get(slotKey)?.onRejected(key, params.restoreDraft);
  }
  if (interrupted)
    patchRun(slotKey, id, {
      recovery: {
        key,
        thread,
        turn,
        message: request.message,
        fileIds: request.attachments ?? [],
        startedAt: now,
      },
    });
  void queryClient.invalidateQueries({
    queryKey: agentKeys.threads(business, params.listTags),
  });
  if (thread)
    void queryClient.invalidateQueries({
      queryKey: agentKeys.messages(business, thread),
    });
  const listener = listeners.get(slotKey);
  if (listener) {
    try {
      await listener.onSettled();
    } catch (error) {
      patchRun(slotKey, id, {
        error: `Refreshing failed. ${errorMessage(error)}`,
      });
    }
  }
  patchRun(slotKey, id, {
    status: interrupted ? "interrupted" : "settled",
    stopping: false,
  });
  if (!interrupted && !listeners.has(slotKey)) removeRun(slotKey, id);
}
