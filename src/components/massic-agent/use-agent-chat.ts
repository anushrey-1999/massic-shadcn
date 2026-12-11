"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import {
  agentKeys,
  errorMessage,
  getLatestThread,
  getMessages,
} from "./agent-api";
import {
  buildChatRequest,
  findAcceptedTurn,
  mergeMessages,
} from "./agent-model";
import {
  agentRunSlotKey,
  clearAgentRun,
  clearAgentRunError,
  getAgentRun,
  registerAgentRunListener,
  startAgentRun,
  stopAgentRun,
  useAgentRun,
} from "./agent-run-store";
import { useAgentHistory } from "./use-agent-history";
import {
  attachmentsReady,
  uploadAgentFile,
  uploadErrorMessage,
  validateAgentFiles,
  type PendingAttachment,
} from "./agent-uploads";
import type {
  AgentConversation,
  AgentId,
  AgentMessage,
  AgentThreadTag,
  ChatRequest,
} from "./types";

export type ChatDraft = { input: string; attachments: PendingAttachment[] };
type Options = {
  agentId: AgentId;
  tag: AgentThreadTag;
  /** Run slot shared by every mode of one surface; defaults to `tag`. */
  slot?: string;
  /** Thread tags shown in the conversation list; defaults to `tag`. */
  listTags?: AgentThreadTag[];
  threadId: string | null;
  initialDraft?: ChatDraft;
  enabled?: boolean;
  confirmedThread?: string;
  onThreadChange: (thread: string | null, previousKey?: string) => void;
  buildRequest?: (
    message: string,
    options?: { omitView?: boolean },
  ) => ChatRequest;
  onTurnEnd?: (message: AgentMessage, thread: string) => void;
  onSettled?: () => Promise<void>;
  settleKeys?: (message: AgentMessage) => QueryKey[];
};
const emptyDraft = (): ChatDraft => ({ input: "", attachments: [] });

/** This controller is mounted per business. The turn itself lives in the run store and survives unmount. */
export function useAgentChat(business: string, options: Options) {
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const queryClient = useQueryClient();
  const threadId = options.threadId;
  const slot = options.slot ?? options.tag;
  const slotKey = agentRunSlotKey(business, slot);
  const run = useAgentRun(business, slot);
  const changeThread = (thread: string | null, previousKey?: string) =>
    optionsRef.current.onThreadChange(thread, previousKey);
  // A turn started before the page unmounted may still be waiting for thread_meta.
  const [draftId, setDraftId] = useState(() => {
    const pending = getAgentRun(business, slot);
    return pending?.tag === options.tag && pending.key.startsWith("draft:")
      ? pending.key
      : "draft:initial";
  });
  const activeKey = threadId ?? draftId;
  const [presentationKeys, setPresentationKeys] = useState<
    Record<string, string>
  >({});
  const presentationKey =
    presentationKeys[activeKey] ??
    (run?.key === activeKey ? run.presentationKey : activeKey);
  const activeRef = useRef(activeKey);
  activeRef.current = activeKey;
  const [drafts, setDrafts] = useState<Record<string, ChatDraft>>(
    (): Record<string, ChatDraft> =>
      options.initialDraft && !options.threadId && draftId === "draft:initial"
        ? { [draftId]: options.initialDraft }
        : {},
  );
  const draftsRef = useRef(drafts);
  const uploads = useRef(new Map<string, AbortController>());
  const [reconciling, setReconciling] = useState(false);
  const [localThreads, setLocalThreads] = useState<
    Record<string, AgentConversation>
  >({});
  const [localError, setLocalError] = useState<string | null>(null);
  const runningKey = run?.status === "running" ? run.key : null;
  const stopping = run?.status === "running" && run.stopping;
  const recovery = run?.recovery ?? null;
  const error = localError ?? run?.error ?? null;
  const setError = useCallback(
    (value: string | null) => {
      setLocalError(value);
      if (value === null) clearAgentRunError(business, slot);
    },
    [business, slot],
  );
  const mounted = useRef(true);
  const listTags = options.listTags ?? [options.tag];
  const listTagsKey = [...listTags].sort().join(",");
  const runConversation =
    run?.conversation && listTags.includes(run.tag)
      ? run.conversation
      : undefined;
  const history = useAgentHistory(
    business,
    threadId,
    options.tag,
    options.enabled ?? true,
    threadId &&
      (localThreads[threadId] ||
        (runConversation?.id === threadId && run?.tag === options.tag))
      ? threadId
      : options.confirmedThread,
    listTags,
  );
  const conversations = useMemo(() => {
    const visible = new Set<string>(listTagsKey.split(","));
    const all = new Map<string, AgentConversation>();
    for (const t of history.threads.data?.pages.flatMap((p) => p.threads) ?? [])
      if (visible.has(t.tag))
        all.set(t.thread_id, {
          id: t.thread_id,
          title: t.title ?? "New chat",
          updatedAt: Date.parse(t.updated_at),
          tag: t.tag,
        });
    if (runConversation)
      all.set(runConversation.id, {
        ...all.get(runConversation.id),
        ...runConversation,
      });
    for (const t of Object.values(localThreads))
      all.set(t.id, { ...all.get(t.id), ...t });
    return [...all.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  }, [history.threads.data, localThreads, listTagsKey, runConversation]);
  const conversation = conversations.find((c) => c.id === activeKey);
  const draft = drafts[activeKey] ?? emptyDraft();
  const runMessages = run?.key === activeKey ? run.messages : undefined;
  const messages = useMemo(
    () => mergeMessages(history.hydrated, runMessages ?? []),
    [history.hydrated, runMessages],
  );
  const knownThread = !threadId || history.threadAllowed;
  // A deep link may point beyond the first thread page; keep paging until it appears.
  useEffect(() => {
    if (
      threadId &&
      !knownThread &&
      history.threads.hasNextPage &&
      !history.threads.isFetching &&
      !history.threads.isError
    )
      void history.threads.fetchNextPage();
  }, [
    threadId,
    knownThread,
    history.threads.hasNextPage,
    history.threads.isFetching,
    history.threads.isError,
    history.threads.fetchNextPage,
  ]);
  const updateDraftAt = useCallback(
    (key: string, update: (draft: ChatDraft) => ChatDraft) => {
      if (!mounted.current) return;
      const next = {
        ...draftsRef.current,
        [key]: update(draftsRef.current[key] ?? emptyDraft()),
      };
      draftsRef.current = next;
      setDrafts(next);
    },
    [],
  );
  const updateDraft = (patch: Partial<ChatDraft>) =>
    updateDraftAt(activeKey, (value) => ({ ...value, ...patch }));
  const newChat = () => {
    const key = `draft:${crypto.randomUUID()}`;
    setDraftId(key);
    activeRef.current = key;
    changeThread(null);
    setError(null);
    return key;
  };
  const selectChat = (id: string) => {
    activeRef.current = id;
    changeThread(id);
    setError(null);
  };
  const upload = async (key: string, item: PendingAttachment) => {
    const controller = new AbortController();
    uploads.current.set(item.id, controller);
    const patch = (changes: Partial<PendingAttachment>) =>
      updateDraftAt(key, (value) => ({
        ...value,
        attachments: value.attachments.map((file) =>
          file.id === item.id ? { ...file, ...changes } : file,
        ),
      }));
    patch({ status: "uploading", error: undefined });
    try {
      const attachment = await uploadAgentFile(
        business,
        item.file,
        controller.signal,
        () => patch({ status: "finalizing" }),
      );
      if (!controller.signal.aborted) patch({ status: "ready", attachment });
    } catch (error) {
      if (!controller.signal.aborted)
        patch({ status: "error", error: uploadErrorMessage(error) });
    } finally {
      uploads.current.delete(item.id);
    }
  };
  const addFiles = (files: File[]) => {
    if (runningKey || recovery) return;
    try {
      validateAgentFiles(
        files,
        draftsRef.current[activeKey]?.attachments.length ?? 0,
      );
    } catch (error) {
      setError(uploadErrorMessage(error));
      return;
    }
    const items = files.map((file) => ({
      id: crypto.randomUUID(),
      file,
      status: "uploading" as const,
    }));
    updateDraftAt(activeKey, (value) => ({
      ...value,
      attachments: [...value.attachments, ...items],
    }));
    for (const item of items) void upload(activeKey, item);
  };
  const removeFile = (id: string) => {
    uploads.current.get(id)?.abort();
    updateDraftAt(activeKey, (value) => ({
      ...value,
      attachments: value.attachments.filter((file) => file.id !== id),
    }));
  };
  const retryFile = (id: string) => {
    const item = draftsRef.current[activeKey]?.attachments.find(
      (file) => file.id === id,
    );
    if (item?.status === "error" && !runningKey) void upload(activeKey, item);
  };
  const stop = () => stopAgentRun(business, slot);
  // Uploads belong to the draft and stop with the page; the turn keeps running in the store.
  useEffect(() => {
    mounted.current = true;
    const pending = uploads.current;
    return () => {
      mounted.current = false;
      for (const controller of pending.values()) controller.abort();
    };
  }, []);
  useEffect(
    () =>
      registerAgentRunListener(slotKey, {
        onKeyChange: (oldKey, newKey) => {
          setPresentationKeys((prev) => ({
            ...prev,
            [newKey]: prev[oldKey] ?? oldKey,
          }));
          updateDraftAt(newKey, () => draftsRef.current[oldKey] ?? emptyDraft());
          if (activeRef.current === oldKey) {
            activeRef.current = newKey;
            optionsRef.current.onThreadChange(newKey, oldKey);
          }
        },
        onTurnEnd: (message, thread) =>
          optionsRef.current.onTurnEnd?.(message, thread),
        onSettled: async () => {
          await optionsRef.current.onSettled?.();
        },
        onRejected: (key, restored) =>
          updateDraftAt(key, (value) => ({
            ...value,
            input: value.input || restored.input,
            attachments: restored.attachments,
          })),
      }),
    [slotKey, updateDraftAt],
  );

  const send = async (
    message?: string,
    sendOptions?: { omitView?: boolean },
  ) => {
    const current = getAgentRun(business, slot);
    if (
      (current && current.status !== "settled") ||
      !business ||
      !knownThread ||
      options.enabled === false
    )
      return;
    const originalDraft = draftsRef.current[activeKey] ?? emptyDraft();
    let request: ChatRequest;
    try {
      if (!attachmentsReady(originalDraft.attachments))
        throw new Error(
          "Wait for your files to finish, or remove failed uploads.",
        );
      request =
        optionsRef.current.buildRequest?.(
          message ?? originalDraft.input,
          sendOptions,
        ) ??
        buildChatRequest({
          agentId: optionsRef.current.agentId,
          threadId: threadId,
          message: message ?? originalDraft.input,
        });
      request = {
        ...request,
        agent_id: optionsRef.current.agentId,
        ...(originalDraft.attachments.length
          ? {
              attachments: originalDraft.attachments.map(
                (file) => file.attachment!.file_id,
              ),
            }
          : {}),
      };
    } catch (e) {
      setError(errorMessage(e));
      return;
    }
    setError(null);
    const started = startAgentRun({
      business,
      slot,
      tag: optionsRef.current.tag,
      key: activeKey,
      presentationKey: presentationKeys[activeKey] ?? activeKey,
      thread: threadId ?? undefined,
      title: conversation?.title,
      request,
      attachments: originalDraft.attachments.map((file) => file.attachment!),
      restoreDraft: {
        input: originalDraft.input || request.message,
        attachments: originalDraft.attachments,
      },
      listTags: optionsRef.current.listTags ?? [optionsRef.current.tag],
      queryClient,
      settleKeys: optionsRef.current.settleKeys,
    });
    updateDraftAt(activeKey, (value) => ({
      ...value,
      input: "",
      attachments: [],
    }));
    await started;
  };
  const reconcile = async () => {
    if (!recovery || reconciling) return;
    setReconciling(true);
    try {
      const thread =
        recovery.thread ??
        (await getLatestThread(business, options.tag))?.thread_id;
      if (!thread) {
        setLocalError(
          "The server has not confirmed whether your message was accepted. Check again or reload before retrying.",
        );
        return;
      }
      const page = await getMessages(business, thread);
      if (!mounted.current) return;
      const turn =
        recovery.turn ??
        findAcceptedTurn(
          page.items,
          recovery.message,
          recovery.fileIds,
          recovery.startedAt,
        );
      const assistant = page.items.find(
        (item) =>
          "turn_id" in item &&
          item.turn_id === turn &&
          item.role === "assistant",
      );
      if (
        !assistant ||
        !("status" in assistant) ||
        !["complete", "cancelled", "error"].includes(assistant.status)
      ) {
        setLocalError(
          "The server has not confirmed this response finished. Check again before continuing.",
        );
        return;
      }
      if (!recovery.thread) {
        setLocalThreads((prev) => ({
          ...prev,
          [thread]: {
            id: thread,
            title: recovery.message.slice(0, 80),
            updatedAt: recovery.startedAt,
            tag: options.tag,
          },
        }));
        updateDraftAt(
          thread,
          () => draftsRef.current[recovery.key] ?? emptyDraft(),
        );
        changeThread(thread, recovery.key);
      }
      await queryClient.invalidateQueries({
        queryKey: agentKeys.messages(business, thread),
      });
      await optionsRef.current.onSettled?.();
      if (mounted.current) {
        clearAgentRun(business, slot);
        setError(null);
      }
    } catch (error) {
      if (mounted.current) setLocalError(errorMessage(error));
    } finally {
      if (mounted.current) setReconciling(false);
    }
  };

  return {
    activeKey,
    presentationKey,
    conversation,
    conversations,
    draft,
    messages,
    history,
    runningKey,
    hasPendingUploads: Object.values(drafts).some((draft) =>
      draft.attachments.some(
        (file) => file.status === "uploading" || file.status === "finalizing",
      ),
    ),
    stopping,
    error,
    creditWarning: run?.creditWarning ?? false,
    knownThread,
    setError,
    updateDraft,
    newChat,
    selectChat,
    send,
    stop,
    addFiles,
    removeFile,
    retryFile,
    recovery,
    reconciling,
    reconcile,
    updateTitle: (id: string, title: string) =>
      setLocalThreads((prev) => ({
        ...prev,
        [id]: { ...conversations.find((c) => c.id === id)!, title },
      })),
  };
}
