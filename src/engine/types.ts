/**
 * Euni requirement engine: types.
 *
 * The engine is pure. It takes a ProfileSnapshot and a requirement tree and
 * returns a status for every node. No database, no UI, no network. This keeps it
 * testable and lets us publish the rule format later as an open standard.
 */

// ---------- Shared vocab ----------

export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type Cefr = (typeof CEFR_LEVELS)[number];

/** Qualification types supported in the pilot (NL, IT, IE, ES, RO + IB + A levels). */
export const QUALIFICATION_TYPES = [
  "ib_diploma",
  "a_levels",
  "irish_leaving_cert",
  "nl_vwo",
  "it_maturita",
  "es_bachillerato",
  "ro_bacalaureat",
  "other_national",
] as const;
export type QualificationType = (typeof QUALIFICATION_TYPES)[number];

export type QualificationStatus = "completed" | "in_progress" | "predicted";

// ---------- Engine input: a read-only snapshot of the common profile ----------

export interface ProfileSnapshot {
  birthDate?: string; // ISO date
  citizenships: string[]; // ISO 3166-1 alpha-2
  residenceCountry?: string;
  nativeLanguages: string[]; // ISO 639-1
  schools: { languageOfInstruction?: string; country?: string }[];
  qualifications: {
    type: QualificationType;
    status: QualificationStatus;
    /** Overall result as issued: IB points, Maturità /100, Bac /10, or an A-level grade set like "AAB". */
    overallResult?: string;
    /** 0-100, computed alongside the original. Never replaces it. */
    normalisedScore?: number;
    subjects: {
      subject: string; // key from the shared subject list, e.g. "mathematics"
      level?: string; // e.g. "HL", "SL", "higher"
      grade: string; // as issued
      predicted: boolean;
    }[];
  }[];
  languageCerts: { language: string; test: string; overallScore: number; cefr?: Cefr; expiry?: string }[];
  admissionTests: { test: string; score: number }[];
  essays: { promptKey?: string; language: string; wordCount: number; status: "draft" | "final" }[];
  recommendations: { role: "teacher" | "counsellor" | "employer" | "other"; status: RecommendationStatus }[];
  documents: { type: string; certifiedCopy: boolean; officialTranslation: boolean }[];
  activityCount: number;
  awardCount: number;
  /** Requirement ids the student has confirmed (self-declared or external steps, fees, questions). */
  confirmations: string[];
}

export type RecommendationStatus = "not_sent" | "sent" | "opened" | "submitted" | "declined";

// ---------- Requirement rules (typed, with parameters) ----------

export type Rule =
  | { type: "qualification"; acceptedTypes: QualificationType[] }
  | {
      type: "min_overall";
      qualificationType?: QualificationType; // omit to compare the normalised score
      min?: string; // in the original scale, e.g. "32" for IB, "AAB" for A levels
      minNormalised?: number;
    }
  | {
      type: "subject_result";
      subject: string;
      minGrade: string;
      level?: string; // e.g. "HL"
      qualificationType?: QualificationType;
    }
  | {
      type: "language";
      language: string;
      minCefr?: Cefr;
      acceptedTests?: { test: string; minScore: number }[];
      exemptIfInstructionLanguage?: boolean;
      exemptIfNative?: boolean;
    }
  | { type: "admission_test"; tests: { test: string; minScore: number }[] }
  | { type: "essay"; promptKey: string; language?: string; maxWords?: number; minWords?: number }
  | { type: "recommendation"; min: number; minFromTeacher?: number }
  | { type: "document"; documentType: string; certifiedCopy?: boolean; officialTranslation?: boolean }
  | { type: "activities"; minCount: number }
  | { type: "eligibility"; minAge?: number; citizenshipIn?: string[]; asOf?: string }
  | { type: "application_question" }
  | { type: "fee"; amount: number; currency: string }
  | { type: "external_step"; description?: string };

export type RuleType = Rule["type"];

export interface AppliesTo {
  citizenshipIn?: string[];
  citizenshipNotIn?: string[];
  qualificationType?: QualificationType[];
}

export interface RuleNode {
  kind: "rule";
  id: string;
  label: string;
  mandatory: boolean;
  appliesTo?: AppliesTo;
  rule: Rule;
}

export interface GroupNode {
  kind: "group";
  id: string;
  label: string;
  op: "ALL" | "ANY" | "AT_LEAST";
  n?: number;
  mandatory: boolean;
  children: RequirementNode[];
}

export type RequirementNode = RuleNode | GroupNode;

// ---------- Engine output ----------

export type Status =
  | "met"
  | "conditionally_met"
  | "missing"
  | "not_met"
  | "needs_review"
  | "not_applicable";

export type Bucket = "met" | "outstanding" | "hidden";

/** Which profile section the student should open to fix an outstanding item. */
export type ProfileSection =
  | "personal"
  | "education"
  | "languages"
  | "tests"
  | "activities"
  | "essays"
  | "recommendations"
  | "documents"
  | "application";

export interface NodeResult {
  id: string;
  label: string;
  status: Status;
  bucket: Bucket;
  mandatory: boolean;
  reason: string;
  fixIn?: ProfileSection;
  children?: NodeResult[];
}

export interface EvaluationSummary {
  root: NodeResult;
  metCount: number;
  outstandingCount: number;
  /** True when every mandatory top-level item is met or conditionally met. */
  ready: boolean;
}
