import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { ProfileSnapshot, QualificationType, RecommendationStatus } from "@/engine";

/** Read the whole common profile into the engine's snapshot shape. */
export async function loadProfileSnapshot(studentId: string, confirmations: string[] = []): Promise<ProfileSnapshot> {
  const s = schema;
  const [student] = await db.select().from(s.students).where(eq(s.students.id, studentId));
  if (!student) throw new Error("Student not found");

  const [schools, quals, certs, tests, essays, recs, docs, acts, awards] = await Promise.all([
    db.select().from(s.schools).where(eq(s.schools.studentId, studentId)),
    db.select().from(s.qualifications).where(eq(s.qualifications.studentId, studentId)),
    db.select().from(s.languageCertificates).where(eq(s.languageCertificates.studentId, studentId)),
    db.select().from(s.admissionTests).where(eq(s.admissionTests.studentId, studentId)),
    db.select().from(s.essays).where(eq(s.essays.studentId, studentId)),
    db.select().from(s.recommendations).where(eq(s.recommendations.studentId, studentId)),
    db.select().from(s.documents).where(eq(s.documents.studentId, studentId)),
    db.select({ id: s.activities.id }).from(s.activities).where(eq(s.activities.studentId, studentId)),
    db.select({ id: s.awards.id }).from(s.awards).where(eq(s.awards.studentId, studentId)),
  ]);
  const subjects = quals.length
    ? await db.select().from(s.subjectResults).where(inArray(s.subjectResults.qualificationId, quals.map((q) => q.id)))
    : [];

  return {
    birthDate: student.birthDate ?? undefined,
    citizenships: student.citizenships,
    residenceCountry: student.residenceCountry ?? undefined,
    nativeLanguages: student.nativeLanguages,
    schools: schools.map((x) => ({ languageOfInstruction: x.languageOfInstruction ?? undefined, country: x.country })),
    qualifications: quals.map((q) => ({
      type: q.type as QualificationType,
      status: q.status,
      overallResult: q.overallResult ?? undefined,
      normalisedScore: q.normalisedScore ?? undefined,
      subjects: subjects
        .filter((x) => x.qualificationId === q.id)
        .map((x) => ({ subject: x.subject, level: x.level ?? undefined, grade: x.grade, predicted: x.predicted })),
    })),
    languageCerts: certs.map((c) => ({
      language: c.language, test: c.test, overallScore: c.overallScore,
      cefr: (c.cefr ?? undefined) as ProfileSnapshot["languageCerts"][number]["cefr"],
      expiry: c.expiry ?? undefined,
    })),
    admissionTests: tests.map((t) => ({ test: t.test, score: t.score })),
    essays: essays.map((e) => ({
      promptKey: e.promptKey ?? undefined, language: e.language, wordCount: e.wordCount,
      status: e.status === "final" ? "final" : "draft",
    })),
    recommendations: recs.map((r) => ({
      role: r.role as ProfileSnapshot["recommendations"][number]["role"],
      status: r.status as RecommendationStatus,
    })),
    documents: docs.map((d) => ({ type: d.type, certifiedCopy: d.certifiedCopy, officialTranslation: d.officialTranslation })),
    activityCount: acts.length,
    awardCount: awards.length,
    confirmations,
  };
}

/** Rough completion state per profile section, for the dashboard. */
export function sectionCompletion(p: ProfileSnapshot, hasName: boolean) {
  return {
    personal: hasName && !!p.birthDate && p.citizenships.length > 0 ? "complete" : hasName ? "in_progress" : "empty",
    education: p.qualifications.length > 0 ? (p.schools.length > 0 ? "complete" : "in_progress") : "empty",
    languages: p.languageCerts.length > 0 || p.nativeLanguages.length > 0 ? "complete" : "empty",
    activities: p.activityCount > 0 ? "complete" : "empty",
    essays: p.essays.some((e) => e.status === "final") ? "complete" : p.essays.length ? "in_progress" : "empty",
    recommendations: p.recommendations.some((r) => r.status === "submitted") ? "complete" : p.recommendations.length ? "in_progress" : "empty",
  } as const;
}
