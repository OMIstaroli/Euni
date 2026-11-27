import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { currentStudent } from "@/lib/session";

/** GDPR right of access and portability: everything stored about the signed-in student. */
export async function GET() {
  const me = await currentStudent();
  if (!me) return new Response("Sign in first", { status: 401 });
  const s = schema;
  const [consents, family, household, schools, qualifications, languages, tests, activities, awards, essays, recommendations, documents, applications] = await Promise.all([
    db.select().from(s.consents).where(eq(s.consents.studentId, me.id)),
    db.select().from(s.familyMembers).where(eq(s.familyMembers.studentId, me.id)),
    db.select().from(s.householdInfo).where(eq(s.householdInfo.studentId, me.id)),
    db.select().from(s.schools).where(eq(s.schools.studentId, me.id)),
    db.select().from(s.qualifications).where(eq(s.qualifications.studentId, me.id)),
    db.select().from(s.languageCertificates).where(eq(s.languageCertificates.studentId, me.id)),
    db.select().from(s.admissionTests).where(eq(s.admissionTests.studentId, me.id)),
    db.select().from(s.activities).where(eq(s.activities.studentId, me.id)),
    db.select().from(s.awards).where(eq(s.awards.studentId, me.id)),
    db.select().from(s.essays).where(eq(s.essays.studentId, me.id)),
    db.select().from(s.recommendations).where(eq(s.recommendations.studentId, me.id)),
    db.select().from(s.documents).where(eq(s.documents.studentId, me.id)),
    db.select().from(s.applications).where(eq(s.applications.studentId, me.id)),
  ]);
  const qIds = qualifications.map((q) => q.id);
  const eIds = essays.map((e) => e.id);
  const [subjects, essayVersions] = await Promise.all([
    qIds.length ? db.select().from(s.subjectResults).where(inArray(s.subjectResults.qualificationId, qIds)) : [],
    eIds.length ? db.select().from(s.essayVersions).where(inArray(s.essayVersions.essayId, eIds)) : [],
  ]);
  const data = {
    exportedAt: new Date().toISOString(),
    profile: me, consents, family, household, schools, qualifications, subjects, languages, tests, activities, awards,
    essays, essayVersions,
    recommendations: recommendations.map(({ submitToken: _t, ...r }) => r),
    documents: documents.map(({ storageKey: _k, ...d }) => ({ ...d, download: `/files/${d.id}` })),
    applications,
  };
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="euni-my-data.json"', "Cache-Control": "no-store" },
  });
}
