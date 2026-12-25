"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/hooks/use-api";
import { profileReferenceKeys } from "@/hooks/use-profile-reference";
import { websiteElementsKey } from "@/hooks/use-website-elements";
import { isOrchestrationActive, isWorkflowActive } from "@/lib/workflow-status";
import type { BusinessInfoFormData } from "@/schemas/ProfileFormSchema";
import type {
  CreateJobRequest,
  JobWriteFields,
  JobResponse,
  UpdateJobRequest,
} from "@/types/profile-v2";
import {
  buildCreateJobRequest,
  buildUpdateJobRequest,
  selectJobCategoryFields,
} from "@/utils/profile-v2-mappers";
import { serializeJobRequest } from "@/utils/profile-job-request";
import { applyWebsiteElementChange, type WebsiteElementChange } from "@/utils/profile-website-element-change";

const JOBS_KEY = "jobs";

export type JobDetails = JobResponse;

/** Legacy Node business-profile shape. It is never sent to Infer. */
export interface BusinessProfilePayload {
  Website?: string;
  Name?: string;
  Description?: string;
  UserDefinedBusinessDescription?: string;
  AOV?: number | string | null;
  LTV?: string | null;
  BrandTerms?: string[] | null;
  RecurringFlag?: string | null;
  PrimaryLocation?: { Location?: string; Country?: string };
  BusinessObjective?: string;
  LocationType?: string;
  USPs?: string[] | null;
  SellingPoints?: string[] | null;
  CTAs?: unknown;
  SocialBrandVoice?: string[] | null;
  WebBrandVoice?: string[] | null;
  ProfileId?: string | null;
  BusinessCategory?: string | null;
  ServiceAreaType?: string | null;
  ServiceAreas?: string[] | null;
  StructuredServiceAreas?: Array<Record<string, unknown>> | null;
  ProfileLocation?: string | null;
  ProfileCountry?: string | null;
  Segment?: string | number | null;
  B2bB2c?: string | null;
  Competitors?: unknown;
  FoundingDate?: string | null;
  LogoUrl?: string | null;
  Locations?: unknown;
  DetailedLocations?: Array<Record<string, unknown>> | null;
  StructuredLocations?: Array<Record<string, unknown>> | null;
  KeyPeople?: Array<Record<string, unknown>> | null;
  LicensesCompliance?: string[] | null;
  AwardsCertifications?: string[] | null;
  ColorsFontsCss?: string | null;
  ImagePhotoLibrary?: Array<string | Record<string, unknown>> | null;
  SocialProfiles?: Array<string | Record<string, unknown>> | null;
  DirectoryProfiles?: Array<string | Record<string, unknown>> | null;
  SupportEmail?: string | null;
  CommsEmail?: string | null;
  [key: string]: unknown;
}

type LocationOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

function assertJobIdentity(job: JobResponse, businessId: string): JobResponse {
  if (!job.job_id) {
    throw new Error("The Job API did not return a job id.");
  }
  if (job.business_id !== businessId) {
    throw new Error("The Job API returned a different business.");
  }
  return job;
}

export function useJobByBusinessId(businessId: string | null) {
  const jobQuery = useQuery<JobResponse | null>({
    queryKey: [JOBS_KEY, "detail", businessId],
    queryFn: async () => {
      if (!businessId) return null;
      try {
        return await api.get<JobResponse>(
          `/jobs/${encodeURIComponent(businessId)}`,
          "python",
        );
      } catch (error) {
        const status = (error as { response?: { status?: number } })?.response
          ?.status;
        if (status === 404) return null;
        throw error;
      }
    },
    enabled: Boolean(businessId),
    staleTime: 30_000,
    gcTime: 30 * 60_000,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => {
      const job = query.state.data;
      if (
        job?.profile_status === "processing" ||
        job?.offering_extraction === "processing" ||
        isOrchestrationActive(job)
      ) {
        return 5_000;
      }
      return job && isWorkflowActive(job) ? 20_000 : false;
    },
    retry: (failureCount, error) => {
      const status = (error as { response?: { status?: number } })?.response
        ?.status;
      return status !== 404 && failureCount < 2;
    },
  });

  return jobQuery;
}

export interface CreateJobParams {
  businessId: string;
  values: BusinessInfoFormData;
  locationOptions?: LocationOption[];
  /** Setup retries may find extracted offerings that must not be replaced. */
  preserveExistingFields?: boolean;
  includeCategories?: boolean;
}

export function useCreateJob() {
  const queryClient = useQueryClient();

  return useMutation<JobResponse, Error, CreateJobParams>({
    retry: false,
    mutationFn: async ({
      businessId,
      values,
      locationOptions = [],
      preserveExistingFields = false,
      includeCategories = false,
    }) => {
      const request: CreateJobRequest = buildCreateJobRequest(
        businessId,
        values,
        locationOptions,
        { includeCategories },
      );
      // A previous create may have succeeded before its follow-up GET failed.
      // Resolve that job before retrying, so creation never duplicates it.
      let existing: JobResponse | null = null;
      try {
        existing = await api.get<JobResponse>(
          `/jobs/${encodeURIComponent(businessId)}`,
          "python",
        );
      } catch (error) {
        if (
          (error as { response?: { status?: number } }).response?.status !== 404
        )
          throw error;
      }
      if (existing?.job_id) {
        assertJobIdentity(existing, businessId);
        if (
          !preserveExistingFields ||
          includeCategories ||
          existing.business_name !== values.businessName
        ) {
          await api.put(
            `/jobs/${encodeURIComponent(businessId)}`,
            "python",
            preserveExistingFields
              ? {
                  business_name: values.businessName,
                  ...(includeCategories ? selectJobCategoryFields(request) : {}),
                }
              : buildUpdateJobRequest(values, locationOptions, "minimal", {
                  includeCategories,
                }),
          );
        }
      } else {
        await api.post<unknown>(
          "/jobs",
          "python",
          serializeJobRequest(request),
        );
      }
      const job = await api.get<JobResponse>(
        `/jobs/${encodeURIComponent(businessId)}`,
        "python",
      );
      return assertJobIdentity(job, businessId);
    },
    onSuccess: (job) => {
      queryClient.setQueryData([JOBS_KEY, "detail", job.business_id], job);
    },
  });
}
export interface UpdateJobParams {
  mode?: "minimal" | "full";
  businessId: string;
  values: BusinessInfoFormData;
  locationOptions?: LocationOption[];
  includePrimaryCategory?: boolean;
  includeCategories?: boolean;
}

export function useUpdateJob() {
  const queryClient = useQueryClient();

  return useMutation<JobResponse, Error, UpdateJobParams>({
    retry: false,
    mutationFn: async ({
      businessId,
      values,
      locationOptions = [],
      mode = "full",
      includePrimaryCategory = false,
      includeCategories = false,
    }) => {
      const request: UpdateJobRequest = buildUpdateJobRequest(
        values,
        locationOptions,
        mode,
        { includePrimaryCategory, includeCategories },
      );
      await api.put<unknown>(
        `/jobs/${encodeURIComponent(businessId)}`,
        "python",
        serializeJobRequest(request),
      );
      const job = await api.get<JobResponse>(
        `/jobs/${encodeURIComponent(businessId)}`,
        "python",
      );
      return assertJobIdentity(job, businessId);
    },
    onSuccess: (job) => {
      queryClient.setQueryData([JOBS_KEY, "detail", job.business_id], job);
    },
  });
}
export function usePatchJob() {
  const queryClient = useQueryClient();

  return useMutation<
    JobResponse,
    Error,
    { businessId: string; request: JobWriteFields }
  >({
    retry: false,
    mutationFn: async ({ businessId, request }) => {
      await api.put<unknown>(
        `/jobs/${encodeURIComponent(businessId)}`,
        "python",
        serializeJobRequest(request),
      );
      const job = await api.get<JobResponse>(
        `/jobs/${encodeURIComponent(businessId)}`,
        "python",
      );
      return assertJobIdentity(job, businessId);
    },
    onSuccess: (job) => {
      queryClient.setQueryData([JOBS_KEY, "detail", job.business_id], job);
    },
  });
}

export function useUpdateWebsiteElements() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { businessId: string; jobId: string; change: WebsiteElementChange }>({
    retry: false,
    mutationFn: async ({ businessId, jobId, change }) => {
      const path = `/jobs/${encodeURIComponent(businessId)}`;
      const fresh = assertJobIdentity(await api.get<JobResponse>(path, "python"), businessId);
      if (fresh.job_id !== jobId) {
        throw new Error("The business job changed. Reopen Profile before saving.");
      }
      if (fresh.profile_status === "processing" || isOrchestrationActive(fresh)) {
        queryClient.setQueryData([JOBS_KEY, "detail", businessId], fresh);
        throw new Error("Wait for the current Profile operation to finish, then try saving again.");
      }
      if (!Array.isArray(fresh.interactive_elements)) {
        throw new Error("Couldn't verify the saved website elements. Try again before replacing the list.");
      }
      const interactive_elements = applyWebsiteElementChange(fresh.interactive_elements, change);
      await api.put<unknown>(path, "python", serializeJobRequest({ interactive_elements }));
    },
    onSuccess: async (_, { businessId }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [JOBS_KEY, "detail", businessId] }),
        queryClient.invalidateQueries({ queryKey: profileReferenceKeys.business(businessId) }),
        queryClient.invalidateQueries({ queryKey: websiteElementsKey(businessId) }),
      ]);
    },
  });
}
