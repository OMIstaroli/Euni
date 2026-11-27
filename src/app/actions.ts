"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { QUALIFICATION_TYPES } from "@/engine";
import { toggleConfirmation } from "@/lib/applications";
import { requireStudent, signInAs, signOut } from "@/lib/session";

// ---------- helpers ----------

const opt = z.preprocess((v) => (v === "" || v === null ? undefined : v), z.string().optional());
const optNum = z.preprocess((v) => (v === "" || v === null ? undefined : Number(v)), z.number().optional());
const list = z.preprocess(
  (v) => String(v ?? "").split(",").map((s) => s.trim()).filter(Boolean),
  z.array(z.string()),
);
const checkbox = z.preprocess((v) => v === "on", z.boolean());
const form = <T extends z.ZodRawShape>(shape: T, fd: FormData) => z.object(shape).parse(Object.fromEntries(fd));
const words = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

function done() {
  revalidatePath("/", "layout");
}

// ---------- session ----------

export async function signInAction(fd: FormData) {
  const { email } = form({ email: z.email() }, fd);
  await signInAs(email);
  redirect("/profile");
}

export async function signOutAction() {
  await signOut();
  redirect("/login");
}

// ---------- 1. personal details ----------

export async function savePersonal(fd: FormData) {
  const me = await requireStudent();
  const d = form(
    {
      firstName: opt, lastName: opt, preferredName: opt, birthDate: opt, gender: opt,
      citizenships: list, residenceCountry: opt, phone: opt, nativeLanguages: list,
    },
    fd,
  );
  await db
    .update(schema.students)
    .set({
      ...d,
      citizenships: d.citizenships.map((c) => c.toUpperCase()),
      residenceCountry: d.residenceCountry?.toUpperCase(),
      nativeLanguages: d.nativeLanguages.map((c) => c.toLowerCase()),
      updatedAt: new Date(),
    })
    .where(eq(schema.students.id, me.id));
  done();
}

// ---------- 2. family ----------

export async function addFamilyMember(fd: FormData) {
  const me = await requireStudent();
  const d = form({ relationship: z.string(), name: opt, email: opt, isLegalGuardian: checkbox, educationEqfLevel: optNum }, fd);
  await db.insert(schema.familyMembers).values({ studentId: me.id, ...d });
  done();
}

// ---------- 3. education ----------

export async function addSchool(fd: FormData) {
  const me = await requireStudent();
  const d = form({ name: z.string().min(1), country: z.string().min(2), city: opt, startDate: opt, endDate: opt, languageOfInstruction: opt }, fd);
  await db.insert(schema.schools).values({ studentId: me.id, ...d, country: d.country.toUpperCase() });
  done();
}

export async function addQualification(fd: FormData) {
  const me = await requireStudent();
  const d = form(
    {
      type: z.enum(QUALIFICATION_TYPES),
      status: z.enum(["completed", "in_progress", "predicted"]),
      overallResult: opt,
      normalisedScore: optNum,
      awardDate: opt,
    },
    fd,
  );
  await db.insert(schema.qualifications).values({ studentId: me.id, ...d });
  done();
}

export async function addSubjectResult(fd: FormData) {
  const me = await requireStudent();
  const d = form({ qualificationId: z.uuid(), subject: z.string().min(1), level: opt, grade: z.string().min(1), predicted: checkbox }, fd);
  const [q] = await db
    .select()
    .from(schema.qualifications)
    .where(and(eq(schema.qualifications.id, d.qualificationId), eq(schema.qualifications.studentId, me.id)));
  if (!q) throw new Error("Not your qualification");
  await db.insert(schema.subjectResults).values({ ...d, subject: d.subject.toLowerCase().trim() });
  done();
}

export async function addLanguageCert(fd: FormData) {
  const me = await requireStudent();
  const d = form({ language: z.string().min(2), test: z.string().min(1), overallScore: z.coerce.number(), cefr: opt, testDate: opt, expiry: opt }, fd);
  await db.insert(schema.languageCertificates).values({ studentId: me.id, ...d, language: d.language.toLowerCase() });
  done();
}

export async function addAdmissionTest(fd: FormData) {
  const me = await requireStudent();
  const d = form({ test: z.string().min(1), score: z.coerce.number(), testDate: opt }, fd);
  await db.insert(schema.admissionTests).values({ studentId: me.id, ...d });
  done();
}

// ---------- 4-5. activities and awards ----------

export async function addActivity(fd: FormData) {
  const me = await requireStudent();
  const d = form(
    { type: z.string(), organisation: opt, role: opt, description: z.string().max(1500).optional(), hoursPerWeek: optNum, weeksPerYear: optNum, ongoing: checkbox },
    fd,
  );
  await db.insert(schema.activities).values({ studentId: me.id, ...d });
  done();
}

export async function addAward(fd: FormData) {
  const me = await requireStudent();
  const d = form({ title: z.string().min(1), awardingBody: opt, level: opt, date: opt }, fd);
  await db.insert(schema.awards).values({ studentId: me.id, ...d });
  done();
}

// ---------- 6. essays (versioned) ----------

export async function saveEssay(fd: FormData) {
  const me = await requireStudent();
  const d = form(
    { id: opt, title: z.string().min(1), promptKey: opt, language: z.string().default("en"), body: z.string().default(""), status: z.enum(["draft", "final"]) },
    fd,
  );
  const wordCount = words(d.body);
  let essayId = d.id;
  if (essayId) {
    await db
      .update(schema.essays)
      .set({ title: d.title, promptKey: d.promptKey, language: d.language, body: d.body, status: d.status, wordCount, updatedAt: new Date() })
      .where(and(eq(schema.essays.id, essayId), eq(schema.essays.studentId, me.id)));
  } else {
    const [e] = await db.insert(schema.essays).values({ studentId: me.id, ...d, wordCount }).returning();
    essayId = e.id;
  }
  await db.insert(schema.essayVersions).values({ essayId, body: d.body, wordCount });
  done();
}

// ---------- 7. recommendations ----------

export async function addRecommendation(fd: FormData) {
  const me = await requireStudent();
  const d = form({ recommenderName: z.string().min(1), recommenderEmail: z.email(), role: z.enum(["teacher", "counsellor", "employer", "other"]), subject: opt }, fd);
  // TODO: email the recommender a link with submitToken. Phase 1 scaffold only records the request.
  await db.insert(schema.recommendations).values({
    studentId: me.id, ...d, status: "sent", requestedAt: new Date(), submitToken: crypto.randomUUID(),
  });
  done();
}

/** DEV-ONLY: simulate the recommender submitting, until the recommender link exists. */
export async function devMarkRecommendationSubmitted(fd: FormData) {
  const me = await requireStudent();
  const id = z.uuid().parse(fd.get("id"));
  await db
    .update(schema.recommendations)
    .set({ status: "submitted", submittedAt: new Date() })
    .where(and(eq(schema.recommendations.id, id), eq(schema.recommendations.studentId, me.id)));
  done();
}

// ---------- documents (metadata only for now) ----------

export async function addDocument(fd: FormData) {
  const me = await requireStudent();
  const d = form({ type: z.string(), fileName: z.string().min(1), language: opt, certifiedCopy: checkbox, officialTranslation: checkbox }, fd);
  // TODO: upload the file to EU object storage and keep its key. Scaffold stores metadata only.
  await db.insert(schema.documents).values({ studentId: me.id, ...d, storageKey: `pending/${crypto.randomUUID()}` });
  done();
}

// ---------- delete any profile item the student owns ----------

const OWNED = {
  family: schema.familyMembers,
  school: schema.schools,
  qualification: schema.qualifications,
  language: schema.languageCertificates,
  test: schema.admissionTests,
  activity: schema.activities,
  award: schema.awards,
  essay: schema.essays,
  recommendation: schema.recommendations,
  document: schema.documents,
} as const;

export async function deleteItem(fd: FormData) {
  const me = await requireStudent();
  const kind = z.enum(["subject", ...(Object.keys(OWNED) as (keyof typeof OWNED)[])]).parse(fd.get("kind"));
  const id = z.uuid().parse(fd.get("id"));
  if (kind === "subject") {
    const [row] = await db
      .select({ id: schema.subjectResults.id })
      .from(schema.subjectResults)
      .innerJoin(schema.qualifications, eq(schema.subjectResults.qualificationId, schema.qualifications.id))
      .where(and(eq(schema.subjectResults.id, id), eq(schema.qualifications.studentId, me.id)));
    if (row) await db.delete(schema.subjectResults).where(eq(schema.subjectResults.id, id));
  } else {
    const t = OWNED[kind];
    await db.delete(t).where(and(eq(t.id, id), eq(t.studentId, me.id)));
  }
  done();
}

// ---------- university list ----------

export async function addToList(fd: FormData) {
  const me = await requireStudent();
  const intakeId = z.uuid().parse(fd.get("intakeId"));
  const existing = await db
    .select()
    .from(schema.applications)
    .where(and(eq(schema.applications.studentId, me.id), eq(schema.applications.intakeId, intakeId)));
  if (!existing.length) await db.insert(schema.applications).values({ studentId: me.id, intakeId });
  done();
}

export async function removeFromList(fd: FormData) {
  const me = await requireStudent();
  const id = z.uuid().parse(fd.get("applicationId"));
  await db.delete(schema.applications).where(and(eq(schema.applications.id, id), eq(schema.applications.studentId, me.id)));
  redirect("/my-list");
}

export async function setSubmissionState(fd: FormData) {
  const me = await requireStudent();
  const id = z.uuid().parse(fd.get("applicationId"));
  const state = z.enum(["not_started", "in_progress", "ready", "submitted", "decision"]).parse(fd.get("state"));
  await db
    .update(schema.applications)
    .set({ submissionState: state })
    .where(and(eq(schema.applications.id, id), eq(schema.applications.studentId, me.id)));
  done();
}

export async function toggleConfirmAction(fd: FormData) {
  const me = await requireStudent();
  const applicationId = z.uuid().parse(fd.get("applicationId"));
  const requirementId = z.uuid().parse(fd.get("requirementId"));
  const [app] = await db
    .select()
    .from(schema.applications)
    .where(and(eq(schema.applications.id, applicationId), eq(schema.applications.studentId, me.id)));
  if (!app) throw new Error("Not your application");
  await toggleConfirmation(applicationId, requirementId);
  done();
}
