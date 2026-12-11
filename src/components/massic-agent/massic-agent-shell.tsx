"use client";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MassicAmoebaLoader } from "@/components/ui/massic-amoeba-loader";
import { PageHeader } from "@/components/molecules/PageHeader";
import { useBusinessProfileById } from "@/hooks/use-business-profiles";
import { cn } from "@/lib/utils";
import { AgentHistorySidebar } from "./agent-history-sidebar";
import { AgentSearchDialog } from "./agent-search-dialog";
import { AgentChatsListView } from "./agent-chats-list-view";
import { AgentChatThread } from "./agent-chat-thread";
import { AgentComposerDock } from "./agent-composer-dock";
import { AgentCitationsDrawer } from "./agent-citations-drawer";
import { canDismissPlan } from "./agent-dismissal";
import { AgentPlannerComposer } from "./agent-planner-composer";
import {
  AgentAttachmentControls,
  AgentAttachmentsProvider,
} from "./agent-attachments";
import { AgentChatFeedback } from "./agent-chat-feedback";
import { attachmentsReady } from "./agent-uploads";
import { AgentPlanWidget } from "./agent-plan-widget";
import { AgentPlanPicker } from "./agent-plan-picker";
import { AgentPlanHeader } from "./agent-plan-header";
import { AgentPlansView } from "./agent-plans-view";
import {
  agentKeys,
  errorMessage,
  getAgentCredits,
  getPlan,
  renameThread,
} from "./agent-api";
import type { AgentEntryAction } from "./agent-links";
import {
  allPlanIds,
  PLAN_SURFACES,
  planActionMessage,
  resourceKey,
  resourcePlanSurface,
} from "./agent-model";
import { usePlannerChat } from "./use-planner-chat";
import type { ChatDraft } from "./use-agent-chat";
import {
  AGENT_CHAT_MODE_TAGS,
  AGENT_CHAT_MODES,
  chatModeForTag,
  isAgentChatMode,
} from "./agent-modes";
import type { AgentChatMode, AgentConversation, ResourceRef } from "./types";
import styles from "./agent.module.css";

type PendingModeDraft = {
  businessId: string;
  mode: AgentChatMode;
  draft: ChatDraft;
};

export function MassicAgentShell({ businessId }: { businessId: string }) {
  const searchParams = useSearchParams();
  const requestedMode = searchParams.get("mode");
  const mode = isAgentChatMode(requestedMode) ? requestedMode : "planner";
  // The workspace remounts per mode; remembering the previous one lets mode-only UI animate between them.
  const [modes, setModes] = useState<{ shown: AgentChatMode; from: AgentChatMode }>({ shown: mode, from: mode });
  if (modes.shown !== mode) setModes({ shown: mode, from: modes.shown });
  const [pendingDraft, setPendingDraft] = useState<PendingModeDraft | null>(
    null,
  );
  const initialDraft =
    pendingDraft &&
    pendingDraft.businessId === businessId &&
    pendingDraft.mode === mode
      ? pendingDraft.draft
      : undefined;
  useEffect(() => {
    if (
      pendingDraft &&
      (pendingDraft.businessId !== businessId || pendingDraft.mode === mode)
    ) {
      setPendingDraft(null);
    }
  }, [businessId, mode, pendingDraft]);
  const { profileData } = useBusinessProfileById(businessId);
  const businessName =
    profileData?.Name || profileData?.DisplayName || "Business";
  useEffect(() => {
    document.documentElement.dataset.massicAgentWorkspace = "active";
    window.dispatchEvent(new Event("massic-agent-workspace-change"));
    return () => {
      delete document.documentElement.dataset.massicAgentWorkspace;
      window.dispatchEvent(new Event("massic-agent-workspace-change"));
    };
  }, []);
  const breadcrumbs = [
    { label: "Home", href: "/" },
    { label: businessName },
    { label: "Massic Agent" },
  ];

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden">
      <PageHeader breadcrumbs={breadcrumbs} showAskMassic={false} />
      <div className="min-h-0 flex-1">
        <AgentAttachmentsProvider
          key={`${businessId}:${mode}`}
          business={businessId}
        >
          <AgentWorkspace
            businessId={businessId}
            mode={mode}
            fromMode={modes.shown === mode ? modes.from : modes.shown}
            initialDraft={initialDraft}
            onCarryDraft={(nextMode, draft) =>
              setPendingDraft(
                draft ? { businessId, mode: nextMode, draft } : null,
              )
            }
          />
        </AgentAttachmentsProvider>
      </div>
    </div>
  );
}
function AgentWorkspace({
  businessId,
  mode,
  fromMode,
  initialDraft,
  onCarryDraft,
}: {
  businessId: string;
  mode: AgentChatMode;
  fromMode: AgentChatMode;
  initialDraft?: ChatDraft;
  onCarryDraft: (nextMode: AgentChatMode, draft: ChatDraft | null) => void;
}) {
  const { tag, supportsPlans } = AGENT_CHAT_MODES[mode];
  const chat = usePlannerChat(businessId, mode, initialDraft);
  const router = useRouter();
  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileHistory, setMobileHistory] = useState(false);
  const [search, setSearch] = useState(false);
  const [changingMode, setChangingMode] = useState(false);
  const [view, setView] = useState<"chat" | "chats" | "plans">(() =>
    searchParams.get("view") === "plans" ? "plans" : "chat",
  );
  const [planPicker, setPlanPicker] = useState(false);
  const [planVisible, setPlanVisible] = useState(true);
  const [planFullscreen, setPlanFullscreen] = useState(false);
  const [citationsOpen, setCitationsOpen] = useState(false);
  const [width, setWidth] = useState(940);
  const [renameTarget, setRenameTarget] = useState<AgentConversation | null>(
    null,
  );
  const [title, setTitle] = useState("");
  const splitRef = useRef<HTMLDivElement>(null);
  const cleanupResize = useRef<(() => void) | null>(null);
  const pendingPlanClearRef = useRef<string | null>(null);
  const entryRef = useRef<string | null>(null);
  const autoSubmitRef = useRef<string | null>(null);
  const [entryBlocked, setEntryBlocked] = useState(false);
  const citationsReturnFocus = useRef<HTMLElement | null>(null);
  const entrySurfaceRaw = searchParams.get("surface");
  const entryActionRaw = searchParams.get("action");
  const entryPlanId = searchParams.get("plan");
  const entryThreadId = searchParams.get("thread");
  const autoSubmit = searchParams.get("submit") === "1";
  const plansSurface =
    entrySurfaceRaw === "webpages" || entrySurfaceRaw === "social_channels"
      ? entrySurfaceRaw
      : null;
  const entrySurface = supportsPlans ? plansSurface : null;
  const preferredAction: AgentEntryAction | undefined =
    supportsPlans &&
    (entryActionRaw === "create" ||
      entryActionRaw === "refine" ||
      entryActionRaw === "activate")
      ? entryActionRaw
      : undefined;
  const planRef = supportsPlans ? chat.draft.resource : null;
  const preferredSurface = planRef
    ? resourcePlanSurface(planRef.type)
    : chat.draft.preferredSurface;
  const planQuery = useQuery({
    queryKey: agentKeys.plan(businessId, planRef?.id ?? ""),
    queryFn: ({ signal }) => getPlan(businessId, planRef!.id, signal),
    enabled: !!planRef,
    retry: false,
  });
  const expectedPlanType =
    planRef?.type === "webpage_plan" ? "webpages" : "social_channels";
  const planSurface = preferredSurface ?? "webpages";
  const plan =
    planQuery.data &&
    (!planQuery.data.plan_type || planQuery.data.plan_type === expectedPlanType)
      ? planQuery.data
      : undefined;
  const planError = planQuery.isError
    ? errorMessage(planQuery.error)
    : planQuery.data && !plan
      ? "This plan does not match the opened plan type."
      : null;
  const ids =
    plan && planRef ? allPlanIds(plan.plan_json ?? [], planRef.type) : [];
  useEffect(() => {
    // Plan links navigate in place, so a cleared entry must allow the same action to open again.
    if (!preferredAction) {
      entryRef.current = null;
      autoSubmitRef.current = null;
      return;
    }
    if (!entrySurface || entryThreadId || chat.conversation) return;
    const key = `${entrySurface}:${preferredAction}:${entryPlanId ?? ""}`;
    if (entryRef.current === key) return;
    entryRef.current = key;
    setView("chat");
    const expectedType =
      entrySurface === "webpages" ? "webpage_plan" : "social_channels_plan";
    if (preferredAction === "create") {
      chat.newChat(null, entrySurface);
      return;
    }
    if (!entryPlanId) {
      chat.newChat(null, entrySurface);
      chat.setError(
        "The requested plan could not be opened. Choose a plan before continuing.",
      );
      return;
    }
    const controller = new AbortController();
    void getPlan(businessId, entryPlanId, controller.signal)
      .then((entryPlan) => {
        if (controller.signal.aborted) return;
        const actualType =
          entryPlan.plan_type === "webpages"
            ? "webpage_plan"
            : entryPlan.plan_type === "social_channels"
              ? "social_channels_plan"
              : null;
        if (actualType !== expectedType) {
          chat.newChat(null, entrySurface);
          chat.setError(
            "This plan does not match the requested action. Choose a matching plan and try again.",
          );
          return;
        }
        chat.newChat({ type: expectedType, id: entryPlan.id }, entrySurface);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        chat.newChat(null, entrySurface);
        chat.setError(
          `The requested plan could not be opened. ${errorMessage(error)}`,
        );
      });
    return () => {
      controller.abort();
      // An aborted entry has not opened its plan. Allow effect replay to load it again.
      if (entryRef.current === key) entryRef.current = null;
    };
  }, [businessId, entryActionRaw, entryPlanId, entrySurfaceRaw, entryThreadId]);
  useEffect(() => {
    if (!entryThreadId || !preferredAction) return;
    const params = new URLSearchParams(searchParams.toString());
    params.delete("surface");
    params.delete("action");
    params.delete("plan");
    params.delete("submit");
    router.replace(
      `/business/${encodeURIComponent(businessId)}/agent?${params.toString()}`,
      { scroll: false },
    );
  }, [businessId, entryThreadId, preferredAction, router, searchParams]);
  useEffect(() => {
    if (
      !autoSubmit ||
      !entrySurface ||
      !preferredAction ||
      (preferredAction !== "create" && preferredAction !== "activate") ||
      chat.conversation ||
      chat.runningKey
    )
      return;
    const key = `${entrySurface}:${preferredAction}:${entryPlanId ?? ""}`;
    if (
      autoSubmitRef.current === key ||
      chat.draft.preferredSurface !== entrySurface
    )
      return;
    if (
      preferredAction === "activate" &&
      (!plan ||
        !planRef ||
        String(planRef.id) !== entryPlanId ||
        plan.valid !== true)
    )
      return;
    if (preferredAction === "create" && planRef) return;
    autoSubmitRef.current = key;
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.delete("submit");
    window.history.replaceState(
      window.history.state,
      "",
      `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`,
    );
    const type =
      entrySurface === "webpages" ? "webpage_plan" : "social_channels_plan";
    void chat.send(
      planActionMessage(preferredAction, type),
      preferredAction === "create" ? { omitView: true } : undefined,
    );
  }, [
    autoSubmit,
    chat.conversation,
    chat.draft.preferredSurface,
    chat.runningKey,
    entryPlanId,
    entrySurface,
    plan,
    planRef,
    preferredAction,
  ]);
  // A plan link that arrives during a turn opens its draft but never sends later on its own.
  useEffect(() => {
    if (!autoSubmit || !entrySurface || !preferredAction || !chat.runningKey)
      return;
    const key = `${entrySurface}:${preferredAction}:${entryPlanId ?? ""}`;
    if (autoSubmitRef.current === key) return;
    autoSubmitRef.current = key;
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.delete("submit");
    window.history.replaceState(
      window.history.state,
      "",
      `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`,
    );
    setEntryBlocked(true);
  }, [autoSubmit, chat.runningKey, entryPlanId, entrySurface, preferredAction]);
  useEffect(() => {
    if (!chat.runningKey) setEntryBlocked(false);
  }, [chat.runningKey]);
  useEffect(() => {
    if (!plan) return;
    const filtered = chat.draft.selectedIds.filter((id) => ids.includes(id));
    if (filtered.length !== chat.draft.selectedIds.length)
      chat.updateDraft({ selectedIds: filtered });
  }, [plan]);
  const rename = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      renameThread(businessId, id, title),
    onSuccess: (result) => {
      chat.updateTitle(result.thread_id, result.title ?? title.trim());
      setRenameTarget(null);
      void qc.invalidateQueries({
        queryKey: agentKeys.threads(businessId, AGENT_CHAT_MODE_TAGS),
      });
    },
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch((v) => !v);
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      cleanupResize.current?.();
    };
  }, []);
  useEffect(() => {
    pendingPlanClearRef.current = null;
    setPlanFullscreen(false);
    setCitationsOpen(false);
    if (planRef) setPlanVisible(true);
  }, [chat.presentationKey, planRef?.type, planRef?.id]);
  const updateViewRoute = (nextView: "chat" | "chats" | "plans") => {
    setView(nextView);
    setMobileHistory(false);
    const params = new URLSearchParams(searchParams.toString());
    if (nextView === "plans") params.set("view", "plans");
    else params.delete("view");
    params.delete("action");
    params.delete("plan");
    params.delete("submit");
    if (nextView !== "plans") params.delete("surface");
    const query = params.toString();
    router.replace(
      `/business/${encodeURIComponent(businessId)}/agent${query ? `?${query}` : ""}`,
      { scroll: false },
    );
  };
  const select = (id: string) => {
    const target = chat.conversations.find((c) => c.id === id);
    const targetMode = target ? chatModeForTag(target.tag) : null;
    if (targetMode && target!.tag !== tag) {
      if (modeDisabled) return;
      routeToMode(targetMode, id);
      setMobileHistory(false);
      return;
    }
    chat.selectChat(id);
    updateViewRoute("chat");
  };
  const newChat = () => {
    chat.newChat();
    updateViewRoute("chat");
  };
  const createNewPlanFromStale = () => {
    chat.newChat(null, planSurface);
    setPlanVisible(false);
    setPlanFullscreen(false);
    updateViewRoute("chat");
  };
  const showPlan = () => {
    pendingPlanClearRef.current = null;
    setPlanVisible(true);
  };
  const openPlan = (r: ResourceRef) => {
    if (!supportsPlans) return;
    pendingPlanClearRef.current = null;
    if (planRef && resourceKey(planRef) === resourceKey(r)) {
      if (planVisible) closePlan(false);
      else setPlanVisible(true);
      return;
    }
    chat.openPlan(r);
    setView("chat");
    setPlanVisible(true);
  };
  const openRename = (conversation: AgentConversation) => {
    setRenameTarget(conversation);
    setTitle(conversation.title);
    rename.reset();
  };
  const streaming = chat.runningKey === chat.activeKey;
  const busyElsewhere = !!chat.runningKey && !streaming;
  const modeDisabled =
    changingMode ||
    !!chat.runningKey ||
    !!chat.recovery ||
    chat.hasPendingUploads;
  const showModeSwitch =
    chat.activeKey.startsWith("draft:") &&
    !chat.messages.length &&
    chat.runningKey !== chat.activeKey;
  // Mode changes stay locked during a turn; opening the running turn's own thread remounts safely because the run lives in the store.
  const routeToMode = (next: AgentChatMode, thread?: string) => {
    const openingRun = !!thread && thread === chat.runningKey;
    if (next === mode || (modeDisabled && !openingRun)) return;
    const carryDraft =
      !thread &&
      (chat.draft.input.length > 0 || chat.draft.attachments.length > 0)
        ? { input: chat.draft.input, attachments: chat.draft.attachments }
        : null;
    onCarryDraft(next, carryDraft);
    setChangingMode(true);
    const params = new URLSearchParams(searchParams.toString());
    for (const key of ["thread", "surface", "action", "plan", "submit", "view"])
      params.delete(key);
    if (next !== "planner") params.set("mode", next);
    else params.delete("mode");
    if (thread) params.set("thread", thread);
    const query = params.toString();
    router.replace(
      `/business/${encodeURIComponent(businessId)}/agent${query ? `?${query}` : ""}`,
      { scroll: false },
    );
  };
  const changeMode = (value: string) => {
    if (isAgentChatMode(value)) routeToMode(value);
  };
  const deepLinkTarget =
    entryThreadId && !chat.knownThread
      ? chat.conversations.find((c) => c.id === entryThreadId)
      : undefined;
  const deepLinkMode =
    deepLinkTarget && deepLinkTarget.tag !== tag
      ? chatModeForTag(deepLinkTarget.tag)
      : null;
  useEffect(() => {
    if (deepLinkMode && entryThreadId) routeToMode(deepLinkMode, entryThreadId);
  }, [deepLinkMode, entryThreadId]);
  const activatePlan = () => {
    if (!planRef || !plan || plan.valid !== true || streaming || busyElsewhere)
      return;
    void chat.send(planActionMessage("activate", planRef.type));
  };
  const closePlan = (clear: boolean) => {
    if (!planRef) return;
    setPlanVisible(false);
    splitRef.current
      ?.querySelector<HTMLTextAreaElement>("textarea")
      ?.focus({ preventScroll: true });
    pendingPlanClearRef.current = clear ? resourceKey(planRef) : null;
    if (
      clear &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      pendingPlanClearRef.current = null;
      chat.updateDraft({ resource: null, selectedIds: [] });
    }
  };
  const finishPlanClose = (event: React.AnimationEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget || planVisible || !planRef) return;
    const closingKey = pendingPlanClearRef.current;
    if (closingKey && closingKey === resourceKey(planRef)) {
      pendingPlanClearRef.current = null;
      chat.updateDraft({ resource: null, selectedIds: [] });
    }
  };
  useEffect(() => {
    const dismiss = (event: KeyboardEvent) => {
      const overlayOpen = !!document.querySelector(
        '[role="dialog"][data-state="open"], [role="alertdialog"], [role="menu"][data-state="open"], [data-slot="popover-content"][data-state="open"]',
      );
      if (
        view === "chat" &&
        planVisible &&
        planRef &&
        canDismissPlan(event, overlayOpen)
      ) {
        event.preventDefault();
        closePlan(false);
      }
    };
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  });
  const loadingMessages =
    !!chat.conversation &&
    chat.history.messages.isLoading &&
    !chat.messages.length;
  const showEmpty =
    !loadingMessages && !chat.messages.length && !chat.history.messages.isError;
  const showCenteredEmpty =
    showEmpty && !planRef && preferredAction !== "refine";
  const creditsQuery = useQuery({
    queryKey: agentKeys.credits(businessId),
    queryFn: ({ signal }) => getAgentCredits(businessId, signal),
    staleTime: 30_000,
    retry: 1,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  const creditBalance = Number(creditsQuery.data?.balance_usd);
  const creditRemainingPercent = Number.isFinite(creditBalance)
    ? Math.min(100, Math.max(0, Math.round((creditBalance / 50) * 100)))
    : null;
  const fallbackHref =
    searchParams.get("from") === "actions"
      ? `/business/${businessId}/actions`
      : `/business/${businessId}/analytics`;
  const goBack = () => {
    if (
      typeof window !== "undefined" &&
      (window.history.length > 1 ||
        document.referrer.startsWith(window.location.origin))
    ) {
      router.back();
      return;
    }
    router.push(fallbackHref);
  };
  const historyProps = {
    conversations: chat.conversations,
    activeId: chat.activeKey,
    activeView: view,
    onSelect: select,
    onRename: openRename,
    onNewChat: newChat,
    onPlans: () => updateViewRoute("plans"),
    onSearch: () => setSearch(true),
    onChats: () => updateViewRoute("chats"),
    loading: chat.history.threads.isLoading,
    error: chat.history.threads.isError
      ? errorMessage(chat.history.threads.error)
      : undefined,
    onRetry: () => {
      void chat.history.threads.refetch();
    },
    hasMore: chat.history.threads.hasNextPage,
    loadingMore: chat.history.threads.isFetchingNextPage,
    onMore: () => {
      void chat.history.threads.fetchNextPage();
    },
    onBack: goBack,
    creditRemainingPercent,
    creditsLoading: creditsQuery.isLoading,
  };
  const composer = (
    <>
      <AgentPlannerComposer
        mode={mode}
        fromMode={fromMode}
        value={chat.draft.input}
        onChange={(input) => chat.updateDraft({ input })}
        preferredSurface={preferredSurface}
        locked={!!chat.conversation}
        centered={showCenteredEmpty}
        resource={planRef}
        selectedCount={chat.draft.selectedIds.length}
        totalCount={ids.length}
        planValid={plan?.valid}
        planLoaded={!!plan}
        onOpenPlans={() => setPlanPicker(true)}
        onShowPlan={showPlan}
        onSend={(message, options) => {
          void chat.send(message, options);
        }}
        onStop={() => {
          void chat.stop();
        }}
        attachments={
          <AgentAttachmentControls
            leadingControl={
              showModeSwitch ? (
                <Select
                  value={mode}
                  onValueChange={changeMode}
                  disabled={modeDisabled}
                >
                  <SelectTrigger
                    id="massic-agent-mode"
                    aria-label="Mode"
                    title="Mode"
                    variant="noBorder"
                    size="sm"
                    className="h-8 cursor-pointer gap-1 rounded-md bg-transparent px-2 text-xs font-medium text-muted-foreground shadow-none hover:bg-muted hover:text-foreground focus-visible:ring-2 disabled:cursor-default disabled:bg-transparent disabled:text-muted-foreground [&_svg]:size-3.5"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent
                    side="top"
                    align="start"
                    className="w-40 shadow-xs"
                  >
                    {Object.entries(AGENT_CHAT_MODES).map(([value, config]) => (
                      <SelectItem
                        key={value}
                        value={value}
                        className="cursor-pointer"
                      >
                        {config.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : undefined
            }
            files={chat.draft.attachments}
            disabled={!!chat.runningKey || !!chat.recovery}
            onAdd={chat.addFiles}
            onRemove={chat.removeFile}
            onRetry={chat.retryFile}
          />
        }
        sendDisabled={!attachmentsReady(chat.draft.attachments)}
        streaming={streaming}
        stopping={chat.stopping}
        disabled={
          !!chat.recovery ||
          busyElsewhere ||
          !chat.knownThread ||
          loadingMessages ||
          chat.history.messages.isError ||
          changingMode
        }
        focusKey={chat.presentationKey}
        preferredAction={preferredAction}
      />
    </>
  );
  const resize = (value: number) =>
    setWidth(
      Math.max(
        560,
        Math.min(value, 1050, (splitRef.current?.clientWidth ?? 1510) - 460),
      ),
    );
  return (
    <div
      className={cn(
        styles.workspace,
        "flex h-full min-h-0 w-full overflow-hidden bg-background",
      )}
    >
      <div
        className={cn(
          "hidden shrink-0 overflow-hidden transition-[width] duration-200 motion-reduce:transition-none md:block",
          collapsed ? "w-12" : "w-[240px]",
        )}
      >
        <AgentHistorySidebar
          {...historyProps}
          collapsed={collapsed}
          onCollapse={() => setCollapsed((v) => !v)}
        />
      </div>
      <Sheet open={mobileHistory} onOpenChange={setMobileHistory}>
        <SheetContent
          side="left"
          showClose={false}
          className="w-[280px] gap-0 p-0"
        >
          <SheetTitle className="sr-only">Chat history</SheetTitle>
          <SheetDescription className="sr-only">
            Choose or start a conversation
          </SheetDescription>
          <AgentHistorySidebar
            {...historyProps}
            collapsed={false}
            onCollapse={() => setMobileHistory(false)}
          />
        </SheetContent>
      </Sheet>
      <AgentSearchDialog
        open={search}
        onOpenChange={setSearch}
        conversations={chat.conversations}
        onSelect={select}
      />
      <Dialog
        open={!!renameTarget}
        onOpenChange={(open) => {
          if (!open) setRenameTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Rename chat</DialogTitle>
            <DialogDescription>
              Use a short title that will be easy to find later.
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (renameTarget && title.trim() && !rename.isPending)
                rename.mutate({ id: renameTarget.id, title });
            }}
          >
            <Input
              aria-label="Conversation title"
              autoFocus
              value={title}
              maxLength={200}
              onChange={(e) => setTitle(e.target.value)}
            />
            <Button type="submit" disabled={rename.isPending || !title.trim()}>
              {rename.isPending ? "Saving…" : "Save"}
            </Button>
          </form>
          {rename.isError && (
            <p role="alert" className="text-sm text-destructive">
              {errorMessage(rename.error)}
            </p>
          )}
        </DialogContent>
      </Dialog>
      <main className="flex min-w-0 flex-1 flex-col">
        <header
          className="flex h-12 shrink-0 items-center gap-1 px-3 md:hidden"
          aria-label="Agent workspace toolbar"
        >
          <Button
            variant="ghost"
            size="icon-sm"
            className="md:hidden"
            aria-label="Open history"
            onClick={() => setMobileHistory(true)}
          >
            <Menu className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Back"
            title="Back"
            onClick={goBack}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </header>
        <div
          ref={splitRef}
          className={cn(
            styles.planWorkspace,
            "relative flex min-h-0 w-full flex-1",
          )}
        >
          <div className="relative flex min-w-0 flex-1 flex-col">
            {view === "plans" ? (
              <AgentPlansView
                businessId={businessId}
                initialSurface={plansSurface ?? "webpages"}
              />
            ) : view === "chats" ? (
              <AgentChatsListView
                conversations={chat.conversations}
                onSelect={select}
                onNewChat={newChat}
                onRename={openRename}
              />
            ) : (
              <>
                {loadingMessages ? (
                  <div className="flex flex-1 items-center justify-center">
                    <MassicAmoebaLoader />
                  </div>
                ) : chat.history.messages.isError ? (
                  <div className="flex-1 p-6" role="alert">
                    <p>{errorMessage(chat.history.messages.error)}</p>
                    <Button
                      variant="outline"
                      className="mt-3"
                      onClick={() => chat.history.messages.refetch()}
                    >
                      Reload conversation
                    </Button>
                  </div>
                ) : showCenteredEmpty ? (
                  <div className="min-h-0 flex-1" />
                ) : showEmpty ? (
                  <div className="min-h-0 flex-1" />
                ) : (
                  <AgentChatThread
                    key={`thread:${chat.presentationKey}`}
                    messages={chat.messages}
                    streaming={streaming}
                    activeResource={planVisible ? planRef : null}
                    onOpenPlan={openPlan}
                    onOpenCitations={(trigger) => {
                      citationsReturnFocus.current = trigger;
                      setCitationsOpen(true);
                    }}
                    hasMore={chat.history.messages.hasNextPage}
                    loadingMore={chat.history.messages.isFetchingNextPage}
                    onLoadMore={() => {
                      void chat.history.messages.fetchNextPage();
                    }}
                  />
                )}
                <div className="mx-auto w-full max-w-3xl space-y-2 px-4 pb-2">
                  <AgentChatFeedback chat={chat} />
                  {busyElsewhere && (
                    <p role="status" className="text-xs text-muted-foreground">
                      A response is running in another chat.{" "}
                      <button
                        className="cursor-pointer underline"
                        onClick={() => select(chat.runningKey!)}
                      >
                        Open that chat
                      </button>{" "}
                      to view or stop it.
                    </p>
                  )}
                  {entryBlocked && (
                    <p role="status" className="text-xs text-muted-foreground">
                      Finish or stop the current response before starting this
                      plan.
                    </p>
                  )}
                  {!chat.knownThread &&
                    !deepLinkMode &&
                    !chat.history.threads.isLoading &&
                    !chat.history.threads.isFetchingNextPage && (
                      <p role="alert" className="text-sm text-destructive">
                        This conversation could not be found for this business.{" "}
                        <button onClick={newChat} className="underline">
                          Start a new chat
                        </button>
                        .
                      </p>
                    )}
                </div>
                <AgentComposerDock
                  centered={showCenteredEmpty}
                  chatKey={chat.presentationKey}
                >
                  {composer}
                </AgentComposerDock>
                {chat.knownThread && (
                  <AgentCitationsDrawer
                    key={`citations:${chat.activeKey}`}
                    business={businessId}
                    thread={chat.activeKey}
                    title={chat.conversation?.title ?? "New chat"}
                    messages={chat.messages}
                    streaming={streaming}
                    open={citationsOpen}
                    onOpenChange={(open) => {
                      if (open) citationsReturnFocus.current = null;
                      setCitationsOpen(open);
                    }}
                    returnFocus={citationsReturnFocus.current}
                  />
                )}
              </>
            )}
          </div>
          {view === "chat" && planRef && (
            <aside
              data-state={planVisible ? "open" : "closed"}
              data-fullscreen={planFullscreen ? "true" : undefined}
              aria-hidden={!planVisible}
              inert={!planVisible}
              onAnimationEnd={finishPlanClose}
              className={styles.planPanel}
              style={{ "--plan-width": `${width}px` } as React.CSSProperties}
            >
              <div
                key={resourceKey(planRef)}
                className={cn(
                  styles.planPanelContent,
                  "flex min-h-0 flex-col border-l border-border bg-general-primary-foreground",
                )}
              >
                {!planFullscreen && (
                  <div
                    role="separator"
                    tabIndex={0}
                    aria-label="Resize plan panel"
                    aria-orientation="vertical"
                    aria-valuenow={width}
                    aria-valuemin={560}
                    aria-valuemax={1050}
                    className="absolute -left-1 top-0 hidden h-full w-2 cursor-col-resize touch-none hover:bg-general-primary/20 focus-visible:bg-general-primary/20 xl:block"
                    onKeyDown={(e) => {
                      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                        e.preventDefault();
                        resize(width + (e.key === "ArrowLeft" ? 20 : -20));
                      }
                    }}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      const start = e.clientX;
                      const startWidth = width;
                      const move = (event: PointerEvent) =>
                        resize(startWidth + start - event.clientX);
                      const end = () => {
                        window.removeEventListener("pointermove", move);
                        window.removeEventListener("pointerup", end);
                        cleanupResize.current = null;
                      };
                      cleanupResize.current?.();
                      cleanupResize.current = end;
                      window.addEventListener("pointermove", move);
                      window.addEventListener("pointerup", end, { once: true });
                    }}
                  />
                )}
                <AgentPlanHeader
                  plan={plan}
                  planId={planRef.id}
                  surface={planSurface}
                  onActivate={activatePlan}
                  activateDisabled={streaming || busyElsewhere}
                  preferredAction={preferredAction}
                  onBackToChat={() => closePlan(false)}
                  fullscreen={planFullscreen}
                  onToggleFullscreen={() =>
                    setPlanFullscreen((value) => !value)
                  }
                  onClose={() => closePlan(true)}
                  className="min-h-12 border-general-border bg-general-border/40 px-3"
                />
                <div className="flex min-h-0 flex-1 flex-col bg-general-primary-foreground p-3">
                  {planQuery.isLoading ? (
                    <div
                      role="status"
                      className="flex items-center gap-2 text-sm"
                    >
                      <MassicAmoebaLoader size={20} label={null} />
                      Loading plan…
                    </div>
                  ) : planError ? (
                    <div role="alert">
                      <p>{planError}</p>
                      <Button
                        variant="outline"
                        onClick={() => planQuery.refetch()}
                      >
                        Retry
                      </Button>
                    </div>
                  ) : plan ? (
                    <AgentPlanWidget
                      plan={plan}
                      type={planRef.type}
                      selectedIds={chat.draft.selectedIds}
                      onSelection={(selectedIds) =>
                        chat.updateDraft({ selectedIds })
                      }
                      onCreateNewPlan={createNewPlanFromStale}
                    />
                  ) : null}
                </div>
                <div className="border-t border-border p-3 xl:hidden">
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => closePlan(false)}
                  >
                    Chat about{" "}
                    {chat.draft.selectedIds.length
                      ? `${chat.draft.selectedIds.length} selected items`
                      : "this plan"}
                  </Button>
                </div>
              </div>
            </aside>
          )}
        </div>
      </main>
      {preferredSurface && (
        <AgentPlanPicker
          businessId={businessId}
          type={PLAN_SURFACES[preferredSurface].resource}
          open={planPicker}
          onOpenChange={setPlanPicker}
          onPick={openPlan}
        />
      )}
    </div>
  );
}
