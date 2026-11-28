/**
 * Euni database schema (PostgreSQL, Drizzle ORM).
 * Mirrors "Euni data model v0.1". Sections:
 *   1. Students and the common profile
 *   2. Universities, programmes, intakes and facts
 *   3. Requirements (one self-referencing table: groups and typed rules)
 *   4. Applications and computed requirement results
 */
import {
  boolean,
  date,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  customType,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });
import type { AppliesTo, Rule } from "@/engine/types";
import type { ComparisonProfile } from "@/lib/comparison";

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();
/** Every university fact carries where it came from and when we last checked it. */
const sourced = {
  sourceUrl: text("source_url"),
  verifiedAt: date("verified_at"),
};

// =====================================================================
// 1. Students and the common profile
// =====================================================================

export const students = pgTable("students", {
  id: id(),
  email: text("email").notNull().unique(), // verified email is the login
  // Personal details (section 1)
  firstName: text("first_name"),
  lastName: text("last_name"),
  preferredName: text("preferred_name"),
  birthDate: date("birth_date"),
  gender: text("gender"), // optional, includes "prefer_not_to_say"
  citizenships: text("citizenships").array().notNull().default([]), // ISO 3166-1 alpha-2
  residenceCountry: text("residence_country"),
  residentSince: date("resident_since"),
  address: jsonb("address").$type<{ line1?: string; line2?: string; city?: string; postcode?: string; country?: string }>(),
  phone: text("phone"),
  nativeLanguages: text("native_languages").array().notNull().default([]), // ISO 639-1
  supportNeeds: text("support_needs"), // special-category data: opt-in, shared per application only
  // Placeholders for EU interoperability (see architecture doc)
  europeanStudentCardNumber: text("esc_number"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// Sign-in: one-time links sent by email, and server-side sessions.
// Only SHA-256 hashes of tokens are stored, never the tokens themselves.
export const loginTokens = pgTable("login_tokens", {
  tokenHash: text("token_hash").primaryKey(),
  email: text("email").notNull(),
  createdAt: createdAt(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
});

export const sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const consents = pgTable("consents", {
  id: id(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // terms | privacy | guardian | share_with_university
  scope: text("scope"), // e.g. a university id for share_with_university
  grantedBy: text("granted_by").notNull(), // "student" or the guardian's email
  grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
  withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
});

// Section 2: family
export const familyMembers = pgTable("family_members", {
  id: id(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  relationship: text("relationship").notNull(), // parent | guardian | sibling | other
  name: text("name"),
  isLegalGuardian: boolean("is_legal_guardian").notNull().default(false),
  email: text("email"),
  phone: text("phone"),
  educationEqfLevel: integer("education_eqf_level"),
  occupation: text("occupation"),
});

export const householdInfo = pgTable("household_info", {
  studentId: uuid("student_id").primaryKey().references(() => students.id, { onDelete: "cascade" }),
  incomeBand: text("income_band"), // only for need-based scholarships; never shared by default
  dependants: integer("dependants"),
});

// Section 3: education
export const qualificationStatus = pgEnum("qualification_status", ["completed", "in_progress", "predicted"]);

export const schools = pgTable("schools", {
  id: id(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  country: text("country").notNull(),
  city: text("city"),
  startDate: date("start_date"),
  endDate: date("end_date"),
  languageOfInstruction: text("language_of_instruction"),
});

export const qualifications = pgTable("qualifications", {
  id: id(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  schoolId: uuid("school_id").references(() => schools.id, { onDelete: "set null" }),
  type: text("type").notNull(), // QualificationType
  eqfLevel: integer("eqf_level").notNull().default(4),
  status: qualificationStatus("status").notNull().default("in_progress"),
  awardDate: date("award_date"),
  overallResult: text("overall_result"), // as issued
  gradingScale: text("grading_scale"),
  normalisedScore: numeric("normalised_score", { mode: "number" }), // computed alongside, never instead
});

export const subjectResults = pgTable("subject_results", {
  id: id(),
  qualificationId: uuid("qualification_id").notNull().references(() => qualifications.id, { onDelete: "cascade" }),
  subject: text("subject").notNull(), // key from shared subject list
  level: text("level"),
  grade: text("grade").notNull(),
  predicted: boolean("predicted").notNull().default(false),
  year: integer("year"),
});

export const languageCertificates = pgTable("language_certificates", {
  id: id(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  language: text("language").notNull(),
  test: text("test").notNull(),
  overallScore: numeric("overall_score", { mode: "number" }).notNull(),
  subScores: jsonb("sub_scores").$type<Record<string, number>>(),
  cefr: text("cefr"),
  testDate: date("test_date"),
  expiry: date("expiry"),
  documentId: uuid("document_id").references((): AnyPgColumn => documents.id, { onDelete: "set null" }),
});

export const admissionTests = pgTable("admission_tests", {
  id: id(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  test: text("test").notNull(), // SAT, TOLC-E, IMAT...
  score: numeric("score", { mode: "number" }).notNull(),
  testDate: date("test_date"),
});

// Section 4 and 5: activities and awards
export const activities = pgTable("activities", {
  id: id(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // sport | arts | volunteering | work | research | leadership | family | other
  organisation: text("organisation"),
  role: text("role"),
  description: text("description"),
  startDate: date("start_date"),
  endDate: date("end_date"),
  ongoing: boolean("ongoing").notNull().default(false),
  hoursPerWeek: integer("hours_per_week"),
  weeksPerYear: integer("weeks_per_year"),
  rank: integer("rank").notNull().default(0),
});

export const awards = pgTable("awards", {
  id: id(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  awardingBody: text("awarding_body"),
  level: text("level"), // school | regional | national | international
  date: date("date"),
  description: text("description"),
});

// Section 6: essays (reusable, versioned)
export const essays = pgTable("essays", {
  id: id(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  promptKey: text("prompt_key"), // common prompt key or a requirement's prompt key
  language: text("language").notNull().default("en"),
  body: text("body").notNull().default(""),
  wordCount: integer("word_count").notNull().default(0),
  status: text("status").notNull().default("draft"), // draft | final
  updatedAt: updatedAt(),
});

export const essayVersions = pgTable("essay_versions", {
  id: id(),
  essayId: uuid("essay_id").notNull().references(() => essays.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  wordCount: integer("word_count").notNull(),
  createdAt: createdAt(),
});

// Section 7: recommendations
export const recommendations = pgTable("recommendations", {
  id: id(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  recommenderName: text("recommender_name").notNull(),
  recommenderEmail: text("recommender_email").notNull(),
  role: text("role").notNull(), // teacher | counsellor | employer | other
  subject: text("subject"),
  status: text("status").notNull().default("not_sent"),
  requestedAt: timestamp("requested_at", { withTimezone: true }),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  /** Recommenders submit through an emailed link holding this token (no account needed). */
  submitToken: text("submit_token"),
  letterText: text("letter_text"),
  declinedAt: timestamp("declined_at", { withTimezone: true }),
  letterDocumentId: uuid("letter_document_id").references((): AnyPgColumn => documents.id, { onDelete: "set null" }),
});

// Shared document store
export const documents = pgTable("documents", {
  id: id(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // transcript | diploma | passport | cv | portfolio | certificate | translation | recommendation
  language: text("language"),
  certifiedCopy: boolean("certified_copy").notNull().default(false),
  officialTranslation: boolean("official_translation").notNull().default(false),
  storageKey: text("storage_key").notNull(), // object storage key (EU region)
  fileName: text("file_name").notNull(),
  contentType: text("content_type"),
  sizeBytes: integer("size_bytes"),
  createdAt: createdAt(),
});

// Small key/value store for app housekeeping, e.g. which university data version is loaded.
export const appMeta = pgTable("app_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// File contents, used when no S3 bucket is configured (the default: one service fewer to set up).
// Keyed by documents.storage_key. Uploads are capped at 4 MB.
export const fileBlobs = pgTable("file_blobs", {
  key: text("key").primaryKey(),
  bytes: bytea("bytes").notNull(),
  createdAt: createdAt(),
});

// =====================================================================
// 2. Universities, programmes, intakes, facts
// =====================================================================

export const universities = pgTable("universities", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(), // English
  localName: text("local_name"),
  country: text("country").notNull(),
  city: text("city").notNull(),
  website: text("website"),
  applicationPortal: text("application_portal"), // Studielink, CAO, Universitaly...
  /** Plain-words summary of how admission works (selection method, deadlines, tests). */
  admissionSummary: text("admission_summary"),
  /** What our research could not find yet, e.g. "scholarships", "English test scores". */
  dataGaps: text("data_gaps").array().notNull().default([]),
  /** Researched requirements in plain words, one entry per topic (documents, language, key dates...). */
  requirementsProfile: jsonb("requirements_profile").$type<Record<string, string>>(),
  /** Same fixed rows for every university, for side-by-side comparison (see components/comparison.tsx). */
  comparisonProfile: jsonb("comparison_profile").$type<ComparisonProfile>(),
  ...sourced,
});

export const programmes = pgTable("programmes", {
  id: id(),
  universityId: uuid("university_id").notNull().references(() => universities.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  degreeType: text("degree_type").notNull().default("bachelor"), // bachelor | integrated_master | master (later)
  eqfLevel: integer("eqf_level").notNull().default(6),
  iscedField: text("isced_field"),
  teachingLanguages: text("teaching_languages").array().notNull().default([]),
  durationYears: numeric("duration_years", { mode: "number" }),
  ects: integer("ects"),
  selectionType: text("selection_type"), // open | numerus_fixus | selective | entrance_exam
  places: integer("places"),
  city: text("city"), // when the programme runs on another campus
  notes: text("notes"),
  ...sourced,
});

export const intakes = pgTable("intakes", {
  id: id(),
  programmeId: uuid("programme_id").notNull().references(() => programmes.id, { onDelete: "cascade" }),
  label: text("label"), // e.g. "Entry 2027-28"
  startDate: date("start_date"),
  applicationOpens: date("application_opens"),
  applicationCloses: date("application_closes"),
  applicationRoute: text("application_route"),
  applicationFee: numeric("application_fee", { mode: "number" }),
  /** False until the team has entered every requirement; students see a warning meanwhile. */
  requirementsComplete: boolean("requirements_complete").notNull().default(false),
  ...sourced,
});

export const admissionStats = pgTable("admission_stats", {
  id: id(),
  universityId: uuid("university_id").references(() => universities.id, { onDelete: "cascade" }),
  programmeId: uuid("programme_id").references(() => programmes.id, { onDelete: "cascade" }),
  year: integer("year").notNull(),
  applicants: integer("applicants"),
  offers: integer("offers"),
  admissionRate: numeric("admission_rate", { mode: "number" }),
  ...sourced,
});

/** A fee belongs to one intake, or to a whole university (the default for its programmes). */
export const tuitionFees = pgTable("tuition_fees", {
  id: id(),
  intakeId: uuid("intake_id").references(() => intakes.id, { onDelete: "cascade" }),
  universityId: uuid("university_id").references(() => universities.id, { onDelete: "cascade" }),
  feeCategory: text("fee_category").notNull(), // national | eu_eea | non_eu | all
  academicYear: text("academic_year"),
  note: text("note"),
  amount: numeric("amount", { mode: "number" }).notNull(),
  currency: text("currency").notNull().default("EUR"),
  period: text("period").notNull().default("year"),
  ...sourced,
});

export const scholarships = pgTable("scholarships", {
  id: id(),
  universityId: uuid("university_id").references(() => universities.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  provider: text("provider").notNull(), // university | government | foundation
  coverage: text("coverage").notNull(), // tuition_waiver | stipend | both
  amount: text("amount"),
  deadline: date("deadline"),
  deadlineNote: text("deadline_note"),
  separateApplication: boolean("separate_application").notNull().default(false),
  conditions: text("conditions"), // human-readable summary; machine rules live in requirements
  link: text("link"),
  ...sourced,
});

// =====================================================================
// 3. Requirements: one table for groups and typed rules
// =====================================================================

export const requirements = pgTable("requirements", {
  id: id(),
  /** Exactly one owner: a programme intake, or a scholarship (eligibility rules). */
  intakeId: uuid("intake_id").references(() => intakes.id, { onDelete: "cascade" }),
  scholarshipId: uuid("scholarship_id").references(() => scholarships.id, { onDelete: "cascade" }),
  parentId: uuid("parent_id").references((): AnyPgColumn => requirements.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // group | rule
  op: text("op"), // ALL | ANY | AT_LEAST (groups)
  n: integer("n"),
  rule: jsonb("rule").$type<Rule>(), // typed parameters (rules)
  label: text("label").notNull(),
  description: text("description"),
  mandatory: boolean("mandatory").notNull().default(true),
  appliesTo: jsonb("applies_to").$type<AppliesTo>(),
  dueDate: date("due_date"),
  sortOrder: integer("sort_order").notNull().default(0),
  ...sourced,
});

// =====================================================================
// 4. Applications
// =====================================================================

export const applications = pgTable("applications", {
  id: id(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  intakeId: uuid("intake_id").notNull().references(() => intakes.id, { onDelete: "cascade" }),
  /** Phase 1: Euni does not submit. The student submits on the portal and records it here. */
  submissionState: text("submission_state").notNull().default("not_started"), // not_started | in_progress | ready | submitted | decision
  createdAt: createdAt(),
});

/** Self-declared and external steps the student has marked done for one application. */
export const confirmations = pgTable(
  "confirmations",
  {
    applicationId: uuid("application_id").notNull().references(() => applications.id, { onDelete: "cascade" }),
    requirementId: uuid("requirement_id").notNull().references(() => requirements.id, { onDelete: "cascade" }),
    note: text("note"),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.applicationId, t.requirementId] })],
);

/** Latest engine output per requirement, stored with a timestamp so students can see what changed. */
export const requirementResults = pgTable(
  "requirement_results",
  {
    applicationId: uuid("application_id").notNull().references(() => applications.id, { onDelete: "cascade" }),
    requirementId: uuid("requirement_id").notNull().references(() => requirements.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    reason: text("reason").notNull(),
    evaluatedAt: timestamp("evaluated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.applicationId, t.requirementId] })],
);
