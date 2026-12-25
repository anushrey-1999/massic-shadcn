"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useForm, useStore } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CircleAlert,
  FileText,
  Loader2,
  RefreshCw,
  Settings,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/molecules/PageHeader";
import { ProfileEditorTemplate } from "./ProfileEditorTemplate";
import { PageElements } from "@/components/organisms/WebChannels/page-elements/page-elements";
import {
  ProfileAgentButton,
  ProfileAgentDialog,
  useProfileAgent,
} from "@/components/massic-agent/profile-agent";
import { PlanModal } from "@/components/molecules/settings/PlanModal";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ProfileActionConfirmDialog } from "@/components/organisms/profile/ProfileActionConfirmDialog";
import { useProfileFormSync } from "@/hooks/use-profile-form-sync";
import { useProfileValidation } from "@/hooks/use-profile-validation";
import { ProfileLoadingBoundary } from "@/components/organisms/profile/ProfileLoadingBoundary";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { useCanFeatureAction, useFeatureActionGuard } from "@/hooks/use-permissions";
import { useUpdateWebsiteElements } from "@/hooks/use-jobs";
import { websiteElementsKey } from "@/hooks/use-website-elements";
import { useToggleBusinessStatus } from "@/hooks/use-linked-businesses";
import { useSubscription } from "@/hooks/use-subscription";
import { profileReferenceKeys } from "@/hooks/use-profile-reference";
import {
  useProfileAnalysis,
  type ProfileAnalysisAction,
} from "@/hooks/use-profile-analysis";
import {
  getRecordedWorkflowStatuses,
  isOrchestrationActive,
  isWorkflowActive,
} from "@/lib/workflow-status";
import { getProfileWorkflowActions } from "@/lib/profile-workflow-actions";
import {
  hasActiveCoreOrGrowthPlan,
  hasActiveGrowthPlan,
  hasBusinessPlanAccess,
  hasWhitelistAccess,
  resolveBusinessSubscription,
} from "@/lib/subscription-status";
import { apiErrorMessage } from "@/lib/api-error";
import {
  businessInfoSchema,
  type BusinessInfoFormData,
} from "@/schemas/ProfileFormSchema";
import { useBusinessStore, type BusinessProfile } from "@/store/business-store";
import {
  buildBusinessProfilePayload,
  mapProfileDataToFormValues,
} from "@/utils/profile-form-mappers";
import {
  mergeJobAndNodeFormValues,
  mapJobToReadOnlyDetails,
} from "@/utils/profile-v2-mappers";
import {
  validateProfileForm,
  validateStrategyProfileFields,
  type ProfileValidationIssue,
} from "@/utils/profile-form-fields";
import type { JobResponse } from "@/types/profile-v2";
import { useIsFreeBusinessAccount } from "@/hooks/use-is-free-business-account";
import {
  FreeBusinessConnectionsDialog,
  useFreeBusinessConnectionsDialog,
} from "@/components/organisms/signup/FreeBusinessConnectionsDialog";
import { useSignupStore } from "@/store/signup-store";
import type { WebsiteElementChange } from "@/utils/profile-website-element-change";

interface ProfileTemplateProps {
  businessId: string;
  profileData?: BusinessProfile | null;
  jobDetails?: JobResponse | null;
  isLoading?: boolean;
  initialReadLoading?: boolean;
  readError?: unknown;
  onRetryLoad?: () => void | Promise<unknown>;
  onUpdateProfile?: (
    payload: any,
    values?: any,
    mode?: "minimal" | "full",
  ) => Promise<{ jobExistsAfterSave?: boolean } | void>;
  onAgentProfileRefresh?: (signal: AbortSignal) => Promise<void>;
}

const ACTIONS: Record<
  ProfileAnalysisAction,
  { title: string; description: string }
> = {
  analyze: {
    title: "Analyze business",
    description:
      "Analyze the business profile and search data to build its growth strategy.",
  },
  search: {
    title: "Rerun search data",
    description: "Refresh search data and regenerate the business strategy.",
  },
  context: {
    title: "Update business context",
    description: "Rebuild the business profile using its saved details.",
  },
};

export default function ProfileTemplate({
  businessId,
  profileData,
  jobDetails,
  isLoading = false,
  initialReadLoading = isLoading,
  readError,
  onRetryLoad,
  onUpdateProfile,
  onAgentProfileRefresh,
}: ProfileTemplateProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const profiles = useBusinessStore((state) => state.profiles);
  const isFreeBusinessAccount = useIsFreeBusinessAccount();
  const resetSignup = useSignupStore((state) => state.reset);
  const isOnboardingReview =
    isFreeBusinessAccount && searchParams.get("onboarding") === "1";
  const locationOptions = useBusinessStore(
    (state) => state.profileForm.locationOptions,
  );
  const locationsLoading = useBusinessStore(
    (state) => state.profileForm.locationsLoading,
  );
  const business =
    profileData ?? profiles.find((profile) => profile.UniqueId === businessId);
  const businessSubscription =
    business?.SubscriptionItems ??
    profiles.find((profile) => profile.UniqueId === businessId)
      ?.SubscriptionItems;
  const isBusinessWhitelisted =
    hasWhitelistAccess(business, businessSubscription) ||
    profiles.some((profile) => profile.isWhitelisted === true);
  const subscription = useSubscription({
    businessId,
    isWhitelisted: isBusinessWhitelisted,
    throwOnReadError: true,
  });
  const isWhitelisted =
    isBusinessWhitelisted || hasWhitelistAccess(subscription.data);
  const analysis = useProfileAnalysis(businessId);
  const unlink = useToggleBusinessStatus();
  const guardSave = useFeatureActionGuard("profile.save");
  const canEditProfile = useCanFeatureAction("profile.save");
  const websiteElementSave = useUpdateWebsiteElements();
  const guardAnalyze = useFeatureActionGuard("actions.acceptPlan");
  const guardUnlink = useFeatureActionGuard("business.unlink");
  const [saving, setSaving] = useState(false);
  const [checkingPlan, setCheckingPlan] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [planPurpose, setPlanPurpose] = useState<"analysis" | "agent">("analysis");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { open: connectionsOpen, onOpenChange: setConnectionsOpen } =
    useFreeBusinessConnectionsDialog();
  const [saveConfirm, setSaveConfirm] = useState(false);
  const [unlinkConfirm, setUnlinkConfirm] = useState(false);
  const [confirmAction, setConfirmAction] =
    useState<ProfileAnalysisAction | null>(null);
  const [issues, setIssues] = useState<ProfileValidationIssue[]>([]);
  const [validationMode, setValidationMode] = useState<
    "save" | "analysis" | null
  >(null);
  const [focusRequest, setFocusRequest] = useState(0);
  const operationRef = useRef(false);
  const currentSubscription = resolveBusinessSubscription(
    subscription.data,
    businessSubscription,
  );
  const hasPlanAccess = hasActiveCoreOrGrowthPlan(
    currentSubscription
      ? {
          ...currentSubscription,
          plan_type:
            currentSubscription.plan_type ??
            currentSubscription.planType ??
            currentSubscription.plan,
        }
      : null,
    isWhitelisted,
  );
  const hasBuiltProfile =
    jobDetails?.has_build_completed ??
    Boolean(jobDetails?.profile_id && jobDetails.profile_status === "success");
  const mode = hasPlanAccess ? "full" : "minimal";
  const serverValues = useMemo(() => {
    const node = mapProfileDataToFormValues(
      profileData ?? null,
      null,
      locationOptions,
    );
    return jobDetails?.job_id
      ? mergeJobAndNodeFormValues(jobDetails, node)
      : node;
  }, [profileData, jobDetails, locationOptions]);
  const initialValues = useRef(serverValues);
  const form = useForm({
    defaultValues: initialValues.current,
    validators: { onBlur: businessInfoSchema as any },
  });
  const values = useStore(form.store, (state) => state.values);
  const validation = useProfileValidation(
    values,
    serverValues.primaryCategory,
    mode,
    { includeClassification: isFreeBusinessAccount },
  );
  const { isDirty, isHydrated, markSaved, markSaveFailed } = useProfileFormSync(
    {
      form,
      serverValues,
      loading: isLoading || locationsLoading,
      saving,
    },
  );
  const { allowNavigation } = useUnsavedChangesGuard({ isDirty });
  const completeOnboarding = () => {
    resetSignup();
    allowNavigation(() =>
      router.replace(`/business/${businessId}/analytics`),
    );
  };
  const serverProcessing =
    jobDetails?.profile_status === "processing" ||
    isOrchestrationActive(jobDetails);
  const checkPlanAccess = async (purpose: "analysis" | "agent") => {
    if (isWhitelisted) return true;
    const hasRequiredAccess = hasPlanAccess;
    const showPlans = () => {
      setPlanPurpose(purpose);
      setPlanOpen(true);
      return false;
    };
    // Missing or failed reads must be checked, not treated as no plan.
    if (
      !hasRequiredAccess &&
      subscription.data !== undefined &&
      !subscription.error
    )
      return showPlans();
    try {
      const latest = await subscription.refetchData();
      const resolved = resolveBusinessSubscription(
        latest,
        businessSubscription,
      );
      return hasActiveCoreOrGrowthPlan(resolved) || showPlans();
    } catch (error) {
      toast.error("Couldn't check the business plan", {
        description: apiErrorMessage(error),
      });
      return false;
    }
  };
  const profileAgent = useProfileAgent({
    businessId,
    job: jobDetails,
    dirty: isDirty,
    saving:
      Boolean(readError) ||
      isLoading ||
      saving ||
      websiteElementSave.isPending ||
      unlink.isPending ||
      analysis.isPending ||
      checkingPlan,
    hasPlanAccess,
    checkPlanAccess: async () => {
      if (operationRef.current) return false;
      operationRef.current = true;
      try {
        return await checkPlanAccess("agent");
      } finally {
        operationRef.current = false;
      }
    },
    onRefresh: onAgentProfileRefresh
      ? async (signal) => {
          await onAgentProfileRefresh(signal);
          if (!signal.aborted) {
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: profileReferenceKeys.business(businessId) }),
              queryClient.invalidateQueries({ queryKey: websiteElementsKey(businessId) }),
            ]);
          }
        }
      : undefined,
  });
  const externalOperationLocked =
    Boolean(readError) ||
    serverProcessing ||
    saving ||
    websiteElementSave.isPending ||
    unlink.isPending ||
    profileAgent.busy ||
    profileAgent.checkingAccess ||
    isLoading;
  const locked = externalOperationLocked || analysis.isPending || checkingPlan;
  const elementBlockedReason = !jobDetails?.job_id
    ? "Save the business profile before adding website elements."
    : !canEditProfile
      ? "You don’t have permission to edit website elements."
      : locked
        ? "Wait for the current Profile operation to finish."
        : undefined;

  const saveWebsiteElement = async (change: WebsiteElementChange) => {
    if (!guardSave() || elementBlockedReason || operationRef.current || !jobDetails?.job_id) {
      throw new Error(elementBlockedReason ?? "Wait for the current Profile operation to finish.");
    }
    operationRef.current = true;
    try {
      await websiteElementSave.mutateAsync({ businessId, jobId: jobDetails.job_id, change });
    } finally {
      operationRef.current = false;
    }
  };
  const workflowActions = getProfileWorkflowActions(jobDetails, {
    locked,
    readError,
  });
  // Preparation owns checkingPlan; it must still respect all other live locks.
  const currentExecutionState = {
    actions: getProfileWorkflowActions(jobDetails, {
      locked: externalOperationLocked,
      readError,
    }),
    isDirty,
    guardAnalyze,
  };
  const executionState = useRef(currentExecutionState);
  executionState.current = currentExecutionState;

  useEffect(() => {
    if (!validationMode) return;
    const next =
      validationMode === "analysis"
        ? validateStrategyProfileFields(values, validation.options)
        : validateProfileForm(values, validation.options);
    setIssues(next);
    if (!next.length) setValidationMode(null);
  }, [
    values,
    validationMode,
    mode,
    validation.options.industries,
    validation.repairPrimaryCategory,
  ]);

  const showIssues = (
    next: ProfileValidationIssue[],
    kind: "save" | "analysis",
  ) => {
    setIssues(next);
    setValidationMode(kind);
    if (next.length) {
      setFocusRequest((request) => request + 1);
      toast.error(next[0].message);
    }
    return next.length > 0;
  };

  const save = async () => {
    if (!guardSave() || locked || operationRef.current || !onUpdateProfile)
      return;
    const submitted = form.state.values;
    operationRef.current = true;
    setSaving(true);
    try {
      if (showIssues(await validation.validate(submitted, "save"), "save"))
        return;
      const payload = buildBusinessProfilePayload(submitted, {
        existingProfile: profileData,
        locationOptions,
        normalizeWebsite: true,
        preserveExistingProfile: true,
      });
      await onUpdateProfile(payload, submitted, mode);
      markSaved(submitted);
      setIssues([]);
      setValidationMode(null);
      toast.success("Business profile saved");
      if (isOnboardingReview) completeOnboarding();
    } catch (error) {
      markSaveFailed();
      toast.error("Couldn't save business profile", {
        description: apiErrorMessage(error),
      });
    } finally {
      operationRef.current = false;
      setSaving(false);
    }
  };

  const checkActionAvailability = (action: ProfileAnalysisAction) => {
    const current = executionState.current;
    const availability = current.actions[action];
    if (availability.disabled) {
      toast.error(availability.disabledReason);
      return false;
    }
    if (current.isDirty) {
      toast.error("Save your changes before analyzing the business.");
      return false;
    }
    return true;
  };

  const checkAnalysisPrerequisites = async (action: ProfileAnalysisAction) => {
    if (!checkActionAvailability(action)) return false;
    if (!(await checkPlanAccess("analysis"))) return false;
    if (!checkActionAvailability(action)) return false;
    try {
      if (
        showIssues(
          await validation.validate(form.state.values, "analysis"),
          "analysis",
        )
      )
        return false;
      return checkActionAvailability(action);
    } catch (error) {
      toast.error("Couldn't validate the business profile", {
        description: apiErrorMessage(error),
      });
      return false;
    }
  };

  const requestAnalysis = async (action: ProfileAnalysisAction) => {
    if (
      !guardAnalyze() ||
      workflowActions[action].disabled ||
      operationRef.current
    )
      return;
    operationRef.current = true;
    setCheckingPlan(true);
    try {
      if (await checkAnalysisPrerequisites(action)) setConfirmAction(action);
    } finally {
      operationRef.current = false;
      setCheckingPlan(false);
    }
  };

  const run = async () => {
    if (
      !confirmAction ||
      workflowActions[confirmAction].disabled ||
      operationRef.current ||
      !guardAnalyze()
    )
      return;
    const action = confirmAction;
    setConfirmAction(null);
    operationRef.current = true;
    try {
      // Recheck every action after confirmation against the latest profile state.
      setCheckingPlan(true);
      if (!(await checkAnalysisPrerequisites(action))) return;
      if (
        !executionState.current.guardAnalyze() ||
        !checkActionAvailability(action)
      )
        return;
      setCheckingPlan(false);
      await analysis.mutateAsync(action);
      toast.success(
        action === "context"
          ? "Business context update started"
          : "Business analysis started",
      );
    } catch (error) {
      toast.error(`Couldn't start ${ACTIONS[action].title.toLowerCase()}`, {
        description: apiErrorMessage(error),
      });
    } finally {
      operationRef.current = false;
      setCheckingPlan(false);
    }
  };

  const confirmUnlink = async () => {
    if (!guardUnlink() || locked || !business?.Id || operationRef.current)
      return;
    operationRef.current = true;
    try {
      await unlink.mutateAsync({
        business: {
          siteUrl: business.Website ?? "",
          displayName: business.Name ?? "Business",
          authId: business.LinkedAuthId ?? "",
          businessProfile: {
            Id: business.Id,
            UniqueId: business.UniqueId,
            IsActive: business.IsActive !== false,
          },
        },
      });
      setUnlinkConfirm(false);
      allowNavigation(() => router.push("/"));
    } catch {
      /* The mutation owns its readable error toast. */
    } finally {
      operationRef.current = false;
    }
  };

  const planType = String(
    currentSubscription?.plan_type ??
      currentSubscription?.planType ??
      currentSubscription?.plan ??
      "",
  )
    .trim()
    .toLowerCase();
  const planSubscription = {
    status: currentSubscription?.status,
    plan_type: planType,
  };
  const hasKnowledgeAccess = hasActiveGrowthPlan(planSubscription, isWhitelisted);
  const currentPlan = !hasBusinessPlanAccess(planSubscription)
    ? "No Plan"
    : planType === "core"
      ? "Core"
      : planType === "growth"
        ? "Growth"
        : planType === "starter"
          ? "Starter"
          : "No Plan";
  const hasFailure =
    jobDetails?.orchestration_status === "error" ||
    jobDetails?.profile_status === "error" ||
    jobDetails?.profile_status === "abandoned";
  const workflowActive = isWorkflowActive(jobDetails);
  const workflowStatuses = getRecordedWorkflowStatuses(jobDetails);
  const queued =
    jobDetails?.orchestration_status === "pending" ||
    (!serverProcessing &&
      workflowStatuses.includes("pending") &&
      !workflowStatuses.includes("processing"));
  const buildingProfile =
    jobDetails?.profile_status === "processing" ||
    jobDetails?.orchestration_status === "build_running";
  const progressTitle = queued
    ? "Business analysis queued"
    : buildingProfile
      ? "Building your business profile"
      : workflowActive
        ? "Building your growth strategy"
        : "Analyzing your business profile";
  const progressDescription = queued
    ? "Your request is queued and will start shortly. You can leave this page and return later."
    : buildingProfile
      ? "Editing is paused while we update your business context. You can leave this page and come back later."
      : "Search data is running for your business. You can make changes in the meantime.";
  const notice =
    serverProcessing || workflowActive || analysis.isPending ? (
      <div
        role="status"
        aria-live="polite"
        className="flex shrink-0 items-center gap-3 border-b bg-general-primary-foreground px-4 py-3 sm:px-6"
      >
        <Loader2 className="size-5 shrink-0 animate-spin text-general-primary" />
        <div>
          <p className="text-sm font-medium">
            {progressTitle}
          </p>
          <p className="mt-1 text-xs text-general-muted-foreground">
            {progressDescription}
          </p>
        </div>
      </div>
    ) : hasFailure ? (
      <div
        role="alert"
        className="flex shrink-0 items-center gap-3 border-b border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
      >
        <CircleAlert className="size-5 shrink-0" />
        <p>
          Business analysis did not complete. Review the saved details and try
          again.
        </p>
      </div>
    ) : undefined;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: business?.Name ?? "Business" },
          { label: "Profile" },
        ]}
      />
      <div className="flex min-h-0 min-w-0 w-full max-w-[1224px] flex-1 p-5">
        <ProfileLoadingBoundary
          key={businessId}
          loading={
            isLoading ||
            initialReadLoading ||
            (!isFreeBusinessAccount &&
              !isWhitelisted &&
              (subscription.loading || !subscription.isFetched)) ||
            validation.catalogLoading ||
            !isHydrated
          }
          error={
            readError ??
            (isFreeBusinessAccount || isWhitelisted
              ? null
              : subscription.error) ??
            validation.catalogError
          }
          onRetry={() =>
            Promise.allSettled([
              onRetryLoad?.(),
              subscription.refetchData(),
              validation.refetchCatalogs(),
            ])
          }
        >
          <ProfileEditorTemplate
            form={form}
            mode={mode}
            readOnlyDetails={mapJobToReadOnlyDetails(jobDetails)}
            knowledgeBusinessId={hasKnowledgeAccess ? businessId : undefined}
            websiteElements={
              <PageElements
                businessId={businessId}
                hasJob={Boolean(jobDetails?.job_id)}
                blockedReason={elementBlockedReason}
                onWrite={saveWebsiteElement}
              />
            }
            referenceProfile={
              mode === "full" && hasBuiltProfile && jobDetails?.profile_id
                ? {
                    businessId,
                    profileId: jobDetails.profile_id,
                    profileStatus: jobDetails.profile_status,
                  }
                : undefined
            }
            extractionStatus={jobDetails?.offering_extraction}
            submissionIssues={validation.displayIssues(issues)}
            showPrimaryCategoryRepair={validation.repairPrimaryCategory}
            showMinimalCategories={isFreeBusinessAccount}
            validationFocusRequest={focusRequest}
            notice={
              <>
                {isFreeBusinessAccount ? (
                  isOnboardingReview ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-general-border bg-general-secondary p-4 sm:p-5">
                      <div>
                        <h2 className="text-sm font-medium">
                          Review your free profile
                        </h2>
                        <p className="mt-1 text-xs text-general-muted-foreground">
                          Check your category, offerings, and competitors. Save
                          any changes before continuing.
                        </p>
                      </div>
                      <Button
                        size="sm"
                        onClick={completeOnboarding}
                        disabled={isDirty}
                      >
                        Continue to analytics
                      </Button>
                    </div>
                  ) : null
                ) : null}
                {notice}
                {readError ? (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-3 border-b border-destructive/30 px-4 py-3 text-sm text-destructive"
                  >
                    <p>
                      {apiErrorMessage(
                        readError,
                        "Couldn't load the business profile.",
                      )}
                    </p>
                    <Button variant="outline" size="sm" onClick={onRetryLoad}>
                      Retry
                    </Button>
                  </div>
                ) : null}
              </>
            }
            onSaveChanges={() => setSaveConfirm(true)}
            onAnalyzeBusiness={() => void requestAnalysis("analyze")}
            saveDisabled={locked || (Boolean(jobDetails?.job_id) && !isDirty)}
            savePending={saving}
            saveDisabledReason={
              locked
                ? "Wait for the current business operation to finish."
                : !isDirty && jobDetails?.job_id
                  ? "No unsaved changes."
                  : undefined
            }
            showAnalyzeBusiness={
              !isFreeBusinessAccount && workflowActions.analyze.visible
            }
            analyzeDisabled={workflowActions.analyze.disabled}
            analyzePending={checkingPlan || analysis.isPending}
            analyzeDisabledReason={workflowActions.analyze.disabledReason}
            isWorkflowProcessing={locked}
            busyReason="Wait for the current business operation to finish."
            initialFieldsLocked={Boolean(jobDetails?.job_id)}
            customHeaderActions={
              !isFreeBusinessAccount &&
              jobDetails?.job_id &&
              onAgentProfileRefresh ? (
                <ProfileAgentButton agent={profileAgent} />
              ) : undefined
            }
            trailingHeaderActions={
              isFreeBusinessAccount ? (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Data connections"
                  title="Data connections"
                  onClick={() => setConnectionsOpen(true)}
                >
                  <Settings className="size-4" aria-hidden="true" />
                </Button>
              ) : (
                <Popover open={settingsOpen} onOpenChange={setSettingsOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Profile settings"
                      title="Profile settings"
                    >
                      <Settings className="size-4" aria-hidden="true" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="end"
                    className="w-64 max-w-[calc(100vw-2rem)] space-y-1 p-2"
                    aria-label="Profile settings"
                  >
                    {(
                      [
                        { action: "search", Icon: RefreshCw },
                        { action: "context", Icon: FileText },
                      ] as const
                    ).map(({ action, Icon }) => (
                      <Button
                        key={action}
                        type="button"
                        variant="ghost"
                        disabled={workflowActions[action].disabled}
                        title={workflowActions[action].disabledReason}
                        className="w-full justify-start gap-2"
                        onClick={() => {
                          if (
                            workflowActions[action].disabled ||
                            operationRef.current ||
                            !guardAnalyze()
                          )
                            return;
                          setSettingsOpen(false);
                          setConfirmAction(action);
                        }}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                        {ACTIONS[action].title}
                      </Button>
                    ))}
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={
                        locked || !business?.Id || business.IsActive === false
                      }
                      className="w-full justify-start gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => {
                        if (guardUnlink()) {
                          setSettingsOpen(false);
                          setUnlinkConfirm(true);
                        }
                      }}
                    >
                      <Unlink className="size-4" aria-hidden="true" />
                      Unlink business
                    </Button>
                  </PopoverContent>
                </Popover>
              )
            }
            className="flex-1"
          />
        </ProfileLoadingBoundary>
      </div>
      {!isFreeBusinessAccount ? (
        <ProfileAgentDialog businessId={businessId} agent={profileAgent} />
      ) : null}
      <FreeBusinessConnectionsDialog
        open={connectionsOpen}
        onOpenChange={setConnectionsOpen}
        businessId={businessId}
        website={business?.Website ?? values.website}
      />
      <ProfileActionConfirmDialog
        action={saveConfirm ? "save" : null}
        onCancel={() => setSaveConfirm(false)}
        onConfirm={() => {
          setSaveConfirm(false);
          void save();
        }}
      />
      {!isFreeBusinessAccount ? <PlanModal
        open={planOpen && !isWhitelisted}
        onClose={() => setPlanOpen(false)}
        showDismissButton
        currentPlan={currentPlan}
        showFooterButtons
        showAlertBar
        alertSeverity="error"
        alertMessage={
          planPurpose === "agent"
            ? "Choose a Core or Growth plan to use the Profile agent."
            : "Choose a Core or Growth plan to analyze this business."
        }
        isDescription={false}
        loading={subscription.loading}
        onSelectPlan={async (planName, action) => {
          if (business)
            await subscription.handleSubscribeToPlan({
              business,
              planName,
              action,
              closeAllModals: () => setPlanOpen(false),
            });
        }}
      /> : null}
      <AlertDialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction
                ? ACTIONS[confirmAction].title
                : "Analyze business"}
              ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction ? ACTIONS[confirmAction].description : ""} Editing
              will be paused while processing runs.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                disabled={
                  confirmAction === null ||
                  workflowActions[confirmAction].disabled
                }
                onClick={() => void run()}
              >
                {confirmAction
                  ? ACTIONS[confirmAction].title
                  : "Analyze business"}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={unlinkConfirm} onOpenChange={setUnlinkConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unlink business?</AlertDialogTitle>
            <AlertDialogDescription>
              This deactivates the business and cancels its associated
              subscription. Linked accounts will no longer be available through
              this business.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={unlink.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                variant="destructive"
                disabled={locked}
                onClick={() => void confirmUnlink()}
              >
                Unlink business
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
