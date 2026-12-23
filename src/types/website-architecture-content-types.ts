export type ArchitectureRequestStatus = "processing" | "success" | "error";
export type ArchitectureContentMode = "auto" | "guided";
export type ArchitectureContentStage = "adhoc" | "brief" | "writing" | "composition" | "review";
export type ArchitectureCurrentStatus = "pending" | "processing" | "needs_answers" | "success" | "no_change" | "failed";

export type ArchitectureFindingSeverity = "P0" | "P1" | "P2";
export type ArchitectureFindingStatus = "open" | "waiting_answer" | "addressed" | "dismissed" | "resolved";
export type ArchitectureFindingActor = "reviewer" | "content";

export interface ArchitectureFindingHistoryEntry {
  status: ArchitectureFindingStatus;
  actor: ArchitectureFindingActor;
  at: string;
  round: number;
  note: string;
  quote?: string | null;
  fix?: string | null;
  question?: string | null;
}

export interface ArchitectureContentFinding {
  id: string;
  round: number;
  rule_id: string;
  severity: ArchitectureFindingSeverity;
  quote: string;
  fix?: string | null;
  question?: string | null;
  status: ArchitectureFindingStatus;
  history?: ArchitectureFindingHistoryEntry[] | null;
}

export interface ArchitectureReviewRound {
  number: number;
  started_at: string;
  finished_at?: string | null;
  groups?: string[] | null;
}

export interface ArchitectureContentReview {
  rounds?: ArchitectureReviewRound[] | null;
  findings?: ArchitectureContentFinding[] | null;
}

export interface ArchitectureAssemblyChange {
  section: string;
  draft: string;
  page: string;
  reason: string;
}

export interface ArchitectureQuestion {
  text: string;
  required: boolean;
}

export interface ArchitectureQuestionRound {
  stage: ArchitectureContentStage;
  context: string | null;
  asked_at: string;
  questions: ArchitectureQuestion[];
}

export interface ArchitectureAnsweredRound extends ArchitectureQuestionRound {
  answered_at: string;
  questions: (ArchitectureQuestion & { answer: string })[];
}

export type ArchitectureSectionField =
  | string
  | number
  | boolean
  | null
  | ArchitectureSectionField[]
  | ArchitectureSectionFields;

export interface ArchitectureSectionFields {
  [key: string]: ArchitectureSectionField;
}

export interface ArchitectureAssemblySection {
  instance_id: string;
  registry_id: string;
  entry_version?: string;
  config?: Record<string, string | number | boolean> | null;
  fields: ArchitectureSectionFields;
  source_section_refs?: string[];
}

export interface ArchitectureContentArtifact {
  schema_version: number;
  page_id: string;
  request_status: ArchitectureRequestStatus;
  action?: "CREATE" | "OPTIMIZE" | "CONSOLIDATE" | null;
  mode?: ArchitectureContentMode;
  origin?: "website_architecture" | "ad_hoc" | "published_page";
  inputs?: {
    business?: { site_url?: string };
    page?: { current_url?: string | null; final_url?: string; page_type?: string };
  };
  request?: {
    request?: string | null;
    instructions?: string | null;
    from_page_id?: string | null;
  } | null;
  current?: {
    stage: ArchitectureContentStage;
    status: ArchitectureCurrentStatus;
    reasons?: { code: string }[] | null;
  };
  questions?: ArchitectureQuestionRound | null;
  answered?: ArchitectureAnsweredRound[] | null;
  resolved_page_id?: string | null;
  /** Latest saved version of the current request; omitted until version 1 exists. */
  page_version?: number;
  /** Identifies the current request; edits send it back so a replaced request is refused. */
  initiated_at?: string;
  assembly?: {
    schema_version?: number;
    registry_version?: string;
    widget_bindings?: {
      version: 1;
      sections: Record<string, {
        form_id?: string;
        cta_ids?: string[];
        cta_slots?: Partial<Record<"cta_ref" | "primary_cta" | "secondary_cta" | "phone_cta_ref", string>>;
        map?: { location_id?: string | null; intent: "specific" | "generic" | "none" };
      }>;
    };
    page?: { h1?: string | null };
    meta?: { title_tag?: string | null; meta_description?: string | null };
    sections: ArchitectureAssemblySection[];
    changes?: ArchitectureAssemblyChange[] | null;
  } | null;
  notes?: {
    gaps?: { text: string; reason: string }[] | null;
    issues?: { message: string }[] | null;
  } | null;
  review?: ArchitectureContentReview | null;
  package?: {
    page?: { h1?: string | null; title_tag?: string | null };
    draft?: string | null;
    sections?: ArchitecturePackageSection[] | null;
  } | null;
}

export interface ArchitecturePackageSection {
  id?: string;
  heading?: string | null;
  markdown?: string | null;
}

export interface ArchitectureContentPostResponse {
  page_id: string;
  artifact: ArchitectureContentArtifact;
}

export type ArchitectureContentTagStatus =
  | "new"
  | "updated"
  | "update_required"
  | "stale"
  | "pending"
  | "processing"
  | "success"
  | "error";

export interface ArchitectureContentTag {
  url: string;
  page_id: string | null;
  status: ArchitectureContentTagStatus | null;
  proposed: boolean;
}

