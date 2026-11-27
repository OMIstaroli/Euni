import { eq, inArray } from "drizzle-orm";
import type { ReactNode } from "react";
import { db, schema } from "@/db";
import { Button, Card, Field } from "@/components/ui";
import { QUALIFICATION_TYPES } from "@/engine";
import { QUALIFICATION_LABELS } from "@/lib/labels";
import { requireStudent } from "@/lib/session";
import {
  addActivity, addAdmissionTest, addAward, addDocument, addFamilyMember, addLanguageCert,
  addQualification, addRecommendation, addSchool, addSubjectResult, deleteItem,
  saveEssay, savePersonal,
} from "../actions";

function Remove({ kind, id }: { kind: string; id: string }) {
  return (
    <form action={deleteItem}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <Button variant="danger">Remove</Button>
    </form>
  );
}

function Row({ children, kind, id }: { children: ReactNode; kind: string; id: string }) {
  return (
    <li className="flex items-start justify-between gap-3 border-b border-slate-100 py-2 text-sm last:border-0">
      <div>{children}</div>
      <Remove kind={kind} id={id} />
    </li>
  );
}

function AddForm({ action, children, cta = "Add" }: { action: (fd: FormData) => Promise<void>; children: ReactNode; cta?: string }) {
  return (
    <form action={action} className="mt-3 grid grid-cols-2 items-end gap-3 rounded-lg bg-slate-50 p-3 md:grid-cols-4">
      {children}
      <div><Button variant="ghost">{cta}</Button></div>
    </form>
  );
}

const SECTIONS = [
  ["personal", "Personal"], ["family", "Family"], ["education", "Education"], ["languages", "Languages and tests"],
  ["activities", "Activities"], ["awards", "Awards"], ["essays", "Essays"], ["recommendations", "Recommendations"], ["documents", "Documents"],
] as const;

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ error?: string; devLink?: string }> }) {
  const me = await requireStudent();
  const { error, devLink } = await searchParams;
  const s = schema;
  const [family, schools, quals, certs, tests, acts, awards, essays, recs, docs] = await Promise.all([
    db.select().from(s.familyMembers).where(eq(s.familyMembers.studentId, me.id)),
    db.select().from(s.schools).where(eq(s.schools.studentId, me.id)),
    db.select().from(s.qualifications).where(eq(s.qualifications.studentId, me.id)),
    db.select().from(s.languageCertificates).where(eq(s.languageCertificates.studentId, me.id)),
    db.select().from(s.admissionTests).where(eq(s.admissionTests.studentId, me.id)),
    db.select().from(s.activities).where(eq(s.activities.studentId, me.id)),
    db.select().from(s.awards).where(eq(s.awards.studentId, me.id)),
    db.select().from(s.essays).where(eq(s.essays.studentId, me.id)),
    db.select().from(s.recommendations).where(eq(s.recommendations.studentId, me.id)),
    db.select().from(s.documents).where(eq(s.documents.studentId, me.id)),
  ]);
  const subjects = quals.length
    ? await db.select().from(s.subjectResults).where(inArray(s.subjectResults.qualificationId, quals.map((q) => q.id)))
    : [];

  return (
    <div className="grid gap-6 md:grid-cols-[180px_1fr]">
      <aside className="hidden md:block">
        <nav className="sticky top-20 flex flex-col gap-1 text-sm">
          {SECTIONS.map(([k, l]) => (
            <a key={k} href={`#${k}`} className="rounded px-2 py-1 text-slate-600 hover:bg-slate-100">{l}</a>
          ))}
        </nav>
      </aside>

      <div className="flex flex-col gap-6">
        <h1 className="text-2xl font-bold">My common profile</h1>
        <p className="-mt-4 text-sm text-slate-500">Fill this once. Euni checks it against every university on your list.</p>
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">Not saved: {error}</p>}
        {devLink && (
          <p role="status" className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
            Development only (no email service set up). The recommender&apos;s link: <a href={devLink} className="break-all underline">{devLink}</a>
          </p>
        )}

        <Card title="1. Personal details" id="personal">
          <form action={savePersonal} className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Field label="Legal first name"><input name="firstName" defaultValue={me.firstName ?? ""} /></Field>
            <Field label="Legal last name"><input name="lastName" defaultValue={me.lastName ?? ""} /></Field>
            <Field label="Preferred name"><input name="preferredName" defaultValue={me.preferredName ?? ""} /></Field>
            <Field label="Date of birth"><input name="birthDate" type="date" defaultValue={me.birthDate ?? ""} /></Field>
            <Field label="Citizenships (country codes, comma separated)"><input name="citizenships" placeholder="RO, IT" defaultValue={me.citizenships.join(", ")} /></Field>
            <Field label="Country of residence"><input name="residenceCountry" placeholder="RO" defaultValue={me.residenceCountry ?? ""} /></Field>
            <Field label="Native languages (codes)"><input name="nativeLanguages" placeholder="ro, en" defaultValue={me.nativeLanguages.join(", ")} /></Field>
            <Field label="Phone"><input name="phone" defaultValue={me.phone ?? ""} /></Field>
            <Field label="Gender (optional)">
              <select name="gender" defaultValue={me.gender ?? ""}>
                <option value="">Not given</option><option value="female">Female</option><option value="male">Male</option>
                <option value="non_binary">Non-binary</option><option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            </Field>
            <div className="flex items-end"><Button>Save personal details</Button></div>
          </form>
        </Card>

        <Card title="2. Family" id="family">
          <ul>{family.map((f) => (
            <Row key={f.id} kind="family" id={f.id}>
              <b>{f.name ?? "Unnamed"}</b> · {f.relationship}{f.isLegalGuardian && " · legal guardian"}{f.email && ` · ${f.email}`}
            </Row>
          ))}</ul>
          <AddForm action={addFamilyMember}>
            <Field label="Relationship"><select name="relationship"><option>parent</option><option>guardian</option><option>sibling</option><option>other</option></select></Field>
            <Field label="Name"><input name="name" /></Field>
            <Field label="Email"><input name="email" type="email" /></Field>
            <label className="flex items-center gap-2"><input type="checkbox" name="isLegalGuardian" className="w-auto" /> Legal guardian</label>
          </AddForm>
        </Card>

        <Card title="3. Education" id="education">
          <h3 className="mb-1 font-medium">Schools</h3>
          <ul>{schools.map((x) => (
            <Row key={x.id} kind="school" id={x.id}><b>{x.name}</b> · {x.city ? `${x.city}, ` : ""}{x.country} · taught in {x.languageOfInstruction ?? "?"}</Row>
          ))}</ul>
          <AddForm action={addSchool} cta="Add school">
            <Field label="School name"><input name="name" required /></Field>
            <Field label="Country"><input name="country" placeholder="RO" required /></Field>
            <Field label="City"><input name="city" /></Field>
            <Field label="Language of instruction"><input name="languageOfInstruction" placeholder="en" /></Field>
          </AddForm>

          <h3 className="mb-1 mt-6 font-medium">Qualifications and subject results</h3>
          <ul className="flex flex-col gap-3">{quals.map((q) => (
            <li key={q.id} className="rounded-lg border border-slate-200 p-3 text-sm">
              <div className="flex items-start justify-between">
                <div><b>{QUALIFICATION_LABELS[q.type as keyof typeof QUALIFICATION_LABELS] ?? q.type}</b> · {q.status.replace("_", " ")}
                  {q.overallResult && ` · overall ${q.overallResult}`}{q.normalisedScore != null && ` · ${q.normalisedScore}% normalised`}</div>
                <Remove kind="qualification" id={q.id} />
              </div>
              <ul className="ml-3 mt-1">{subjects.filter((x) => x.qualificationId === q.id).map((x) => (
                <Row key={x.id} kind="subject" id={x.id}>{x.subject} {x.level && `(${x.level})`}: <b>{x.grade}</b>{x.predicted && " predicted"}</Row>
              ))}</ul>
              <AddForm action={addSubjectResult} cta="Add subject">
                <input type="hidden" name="qualificationId" value={q.id} />
                <Field label="Subject"><input name="subject" placeholder="mathematics" required /></Field>
                <Field label="Level"><input name="level" placeholder="HL" /></Field>
                <Field label="Grade as issued"><input name="grade" placeholder="6" required /></Field>
                <label className="flex items-center gap-2"><input type="checkbox" name="predicted" className="w-auto" /> Predicted</label>
              </AddForm>
            </li>
          ))}</ul>
          <AddForm action={addQualification} cta="Add qualification">
            <Field label="Type">
              <select name="type">{QUALIFICATION_TYPES.map((t) => <option key={t} value={t}>{QUALIFICATION_LABELS[t]}</option>)}</select>
            </Field>
            <Field label="Status">
              <select name="status"><option value="in_progress">In progress</option><option value="predicted">Predicted</option><option value="completed">Completed</option></select>
            </Field>
            <Field label="Overall result as issued"><input name="overallResult" placeholder="34 or AAB or 9.50" /></Field>
            <Field label="Normalised % (if known)"><input name="normalisedScore" type="number" min="0" max="100" /></Field>
          </AddForm>
        </Card>

        <Card title="Languages and admission tests" id="languages">
          <ul>{certs.map((c) => (
            <Row key={c.id} kind="language" id={c.id}><b>{c.test}</b> {c.overallScore} · {c.language}{c.cefr && ` · ${c.cefr}`}</Row>
          ))}</ul>
          <AddForm action={addLanguageCert} cta="Add certificate">
            <Field label="Language"><input name="language" placeholder="en" required /></Field>
            <Field label="Test"><select name="test"><option>IELTS</option><option>TOEFL iBT</option><option>Cambridge C1 Advanced</option><option>DELE</option><option>CILS</option></select></Field>
            <Field label="Overall score"><input name="overallScore" type="number" step="0.5" required /></Field>
            <Field label="CEFR level"><select name="cefr"><option value="">?</option>{["A1","A2","B1","B2","C1","C2"].map((l) => <option key={l}>{l}</option>)}</select></Field>
          </AddForm>
          <div id="tests" className="scroll-mt-20" />
          <h3 className="mb-1 mt-6 font-medium">Admission tests</h3>
          <ul>{tests.map((t) => <Row key={t.id} kind="test" id={t.id}><b>{t.test}</b> {t.score}</Row>)}</ul>
          <AddForm action={addAdmissionTest} cta="Add test">
            <Field label="Test"><input name="test" placeholder="SAT, TOLC-E" required /></Field>
            <Field label="Score"><input name="score" type="number" required /></Field>
            <Field label="Date"><input name="testDate" type="date" /></Field>
          </AddForm>
        </Card>

        <Card title="4. Extracurricular activities" id="activities">
          <ul>{acts.map((a) => (
            <Row key={a.id} kind="activity" id={a.id}><b>{a.role ?? a.type}</b>{a.organisation && ` at ${a.organisation}`}<div className="text-slate-500">{a.description}</div></Row>
          ))}</ul>
          <AddForm action={addActivity} cta="Add activity">
            <Field label="Type"><select name="type">{["sport","arts","volunteering","work","research","leadership","family","other"].map((t) => <option key={t}>{t}</option>)}</select></Field>
            <Field label="Organisation"><input name="organisation" /></Field>
            <Field label="Role"><input name="role" /></Field>
            <Field label="Hours per week"><input name="hoursPerWeek" type="number" /></Field>
            <Field label="Description (about 150 words)" className="col-span-2 md:col-span-3"><textarea name="description" rows={2} maxLength={1500} /></Field>
          </AddForm>
        </Card>

        <Card title="5. Awards" id="awards">
          <ul>{awards.map((a) => <Row key={a.id} kind="award" id={a.id}><b>{a.title}</b>{a.level && ` · ${a.level}`}{a.awardingBody && ` · ${a.awardingBody}`}</Row>)}</ul>
          <AddForm action={addAward} cta="Add award">
            <Field label="Title"><input name="title" required /></Field>
            <Field label="Awarding body"><input name="awardingBody" /></Field>
            <Field label="Level"><select name="level"><option>school</option><option>regional</option><option>national</option><option>international</option></select></Field>
          </AddForm>
        </Card>

        <Card title="6. Essays" id="essays">
          <div className="flex flex-col gap-4">
            {[...essays, null].map((e) => (
              <form key={e?.id ?? "new"} action={saveEssay} className="flex flex-col gap-2 rounded-lg border border-slate-200 p-3">
                {e && <input type="hidden" name="id" value={e.id} />}
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <Field label="Title"><input name="title" defaultValue={e?.title ?? ""} placeholder="Motivation letter" required /></Field>
                  <Field label="Prompt key"><input name="promptKey" defaultValue={e?.promptKey ?? ""} placeholder="unibuc-motivation" /></Field>
                  <Field label="Language"><input name="language" defaultValue={e?.language ?? "en"} /></Field>
                  <Field label="Status"><select name="status" defaultValue={e?.status ?? "draft"}><option value="draft">Draft</option><option value="final">Final</option></select></Field>
                </div>
                <textarea name="body" rows={e ? 6 : 3} defaultValue={e?.body ?? ""} placeholder="Start writing..." />
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{e ? `${e.wordCount} words · each save keeps a version` : "New essay"}</span>
                  <Button variant="ghost">{e ? "Save" : "Create essay"}</Button>
                </div>
              </form>
            ))}
          </div>
        </Card>

        <Card title="7. Letters of recommendation" id="recommendations">
          <p className="mb-2 text-xs text-slate-500">Recommenders will be told that you may read their letter (GDPR right of access).</p>
          <ul>{recs.map((r) => (
            <Row key={r.id} kind="recommendation" id={r.id}>
              <b>{r.recommenderName}</b> · {r.role} · <span className={r.status === "submitted" ? "text-green-700" : r.status === "declined" ? "text-red-700" : "text-amber-700"}>
                {r.status === "submitted" ? "letter received" : r.status === "declined" ? "declined" : "waiting for the letter"}
              </span>
              {r.letterDocumentId && <> · <a href={`/files/${r.letterDocumentId}`} className="text-brand underline">read letter</a></>}
              {r.letterText && <details className="mt-1"><summary className="cursor-pointer text-brand">Read letter</summary><p className="mt-1 whitespace-pre-wrap text-slate-700">{r.letterText}</p></details>}
            </Row>
          ))}</ul>
          <AddForm action={addRecommendation} cta="Request letter">
            <Field label="Name"><input name="recommenderName" required /></Field>
            <Field label="Email"><input name="recommenderEmail" type="email" required /></Field>
            <Field label="Role"><select name="role"><option>teacher</option><option>counsellor</option><option>employer</option><option>other</option></select></Field>
            <Field label="Subject taught"><input name="subject" /></Field>
          </AddForm>
        </Card>

        <Card title="Documents" id="documents">
          <p className="mb-2 text-xs text-slate-500">PDF, JPG or PNG, up to 4 MB. Files are stored in the EU and only you can open them.</p>
          <ul>{docs.map((d) => (
            <Row key={d.id} kind="document" id={d.id}><a href={`/files/${d.id}`} className="font-medium text-brand underline">{d.fileName}</a> · {d.type}{d.certifiedCopy && " · certified copy"}{d.officialTranslation && " · official translation"}</Row>
          ))}</ul>
          <AddForm action={addDocument} cta="Add document">
            <Field label="Type"><select name="type">{["transcript","diploma","passport","cv","portfolio","certificate","translation","recommendation"].map((t) => <option key={t}>{t}</option>)}</select></Field>
            <Field label="File"><input name="file" type="file" required accept=".pdf,.jpg,.jpeg,.png" /></Field>
            <label className="flex items-center gap-2"><input type="checkbox" name="certifiedCopy" className="w-auto" /> Certified copy</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="officialTranslation" className="w-auto" /> Official translation</label>
          </AddForm>
        </Card>
      </div>
    </div>
  );
}
