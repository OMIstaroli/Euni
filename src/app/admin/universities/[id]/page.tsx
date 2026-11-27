import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { Button, Card, Field } from "@/components/ui";
import {
  deleteProgramme, deleteScholarship, deleteUniversity, saveIntake, saveProgramme, saveScholarship, saveUniversity,
} from "../../actions";
import { Checked, COUNTRY_OPTIONS, DeleteButton, Details, ErrorBanner, Grid, SELECTION_OPTIONS, SourceFields } from "../../ui";

type Programme = typeof schema.programmes.$inferSelect;
type Scholarship = typeof schema.scholarships.$inferSelect;

function ProgrammeFields({ p }: { p?: Programme }) {
  return (
    <Grid>
      <Field label="Programme name"><input name="name" defaultValue={p?.name ?? ""} required placeholder="BSc Economics" /></Field>
      <Field label="Taught in (language codes)"><input name="teachingLanguages" defaultValue={p?.teachingLanguages.join(", ") ?? "en"} /></Field>
      <Field label="Degree">
        <select name="degreeType" defaultValue={p?.degreeType ?? "bachelor"}><option value="bachelor">Bachelor</option><option value="integrated_master">Integrated master</option></select>
      </Field>
      <Field label="Duration (years)"><input name="durationYears" type="number" step="0.5" defaultValue={p?.durationYears ?? ""} /></Field>
      <Field label="ECTS"><input name="ects" type="number" defaultValue={p?.ects ?? ""} /></Field>
      <Field label="Selection">
        <select name="selectionType" defaultValue={p?.selectionType ?? ""}><option value="">Unknown</option>{SELECTION_OPTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      </Field>
      <Field label="Places (if published)"><input name="places" type="number" defaultValue={p?.places ?? ""} /></Field>
      <SourceFields sourceUrl={p?.sourceUrl} verifiedAt={p?.verifiedAt} />
    </Grid>
  );
}

function ScholarshipFields({ s }: { s?: Scholarship }) {
  return (
    <Grid>
      <Field label="Name"><input name="name" defaultValue={s?.name ?? ""} required /></Field>
      <Field label="Provider">
        <select name="provider" defaultValue={s?.provider ?? "university"}><option value="university">University</option><option value="government">Government</option><option value="foundation">Foundation</option></select>
      </Field>
      <Field label="Covers">
        <select name="coverage" defaultValue={s?.coverage ?? "tuition_waiver"}><option value="tuition_waiver">Tuition waiver</option><option value="stipend">Stipend</option><option value="both">Both</option></select>
      </Field>
      <Field label="Amount (as published)"><input name="amount" defaultValue={s?.amount ?? ""} placeholder="Full tuition, or 5,000 EUR per year" /></Field>
      <Field label="Deadline"><input name="deadline" type="date" defaultValue={s?.deadline ?? ""} /></Field>
      <Field label="Link"><input name="link" type="url" defaultValue={s?.link ?? ""} /></Field>
      <Field label="Who can get it" className="md:col-span-2"><textarea name="conditions" rows={2} defaultValue={s?.conditions ?? ""} placeholder="Non-EU students with excellent grades" /></Field>
      <label className="flex items-center gap-2 pt-6"><input type="checkbox" name="separateApplication" className="w-auto" defaultChecked={s?.separateApplication} /> Needs a separate application</label>
      <SourceFields sourceUrl={s?.sourceUrl} verifiedAt={s?.verifiedAt} />
    </Grid>
  );
}

export default async function AdminUniversity({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const back = `/admin/universities/${id}`;
  const [u] = await db.select().from(schema.universities).where(eq(schema.universities.id, id));
  if (!u) notFound();
  const programmes = await db.select().from(schema.programmes).where(eq(schema.programmes.universityId, id)).orderBy(asc(schema.programmes.name));
  const intakes = programmes.length
    ? await db.select().from(schema.intakes).where(inArray(schema.intakes.programmeId, programmes.map((p) => p.id))).orderBy(asc(schema.intakes.startDate))
    : [];
  const scholarships = await db.select().from(schema.scholarships).where(eq(schema.scholarships.universityId, id));

  return (
    <>
      <div>
        <Link href="/admin" className="text-sm text-brand hover:underline">All universities</Link>
        <h1 className="text-2xl font-bold">{u.name}</h1>
      </div>
      <ErrorBanner error={error} />

      <Card title="University details" aside={<Checked table="university" id={u.id} verifiedAt={u.verifiedAt} back={back} />}>
        <form action={saveUniversity} className="flex flex-col gap-3">
          <input type="hidden" name="id" value={u.id} />
          <input type="hidden" name="back" value={back} />
          <Grid>
            <Field label="Name in English"><input name="name" defaultValue={u.name} required /></Field>
            <Field label="Name in local language"><input name="localName" defaultValue={u.localName ?? ""} /></Field>
            <Field label="Country">
              <select name="country" defaultValue={u.country}>{COUNTRY_OPTIONS.map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select>
            </Field>
            <Field label="City"><input name="city" defaultValue={u.city} required /></Field>
            <Field label="Website"><input name="website" type="url" defaultValue={u.website ?? ""} /></Field>
            <Field label="Where students apply"><input name="applicationPortal" defaultValue={u.applicationPortal ?? ""} /></Field>
            <SourceFields sourceUrl={u.sourceUrl} verifiedAt={u.verifiedAt} />
          </Grid>
          <div><Button>Save</Button></div>
        </form>
      </Card>

      <Card title={`Programmes (${programmes.length})`}>
        <div className="flex flex-col gap-3">
          {programmes.map((p) => (
            <div key={p.id} className="flex flex-col gap-2 rounded-lg border border-slate-200 p-3">
              <Details summary={<span className="font-medium">{p.name}</span>}>
                <form action={saveProgramme} className="flex flex-col gap-3">
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="back" value={back} />
                  <ProgrammeFields p={p} />
                  <div className="flex gap-2"><Button>Save programme</Button></div>
                </form>
                <div className="mt-2"><DeleteButton action={deleteProgramme} id={p.id} back={back} label="Delete programme" /></div>
              </Details>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-slate-500">Intakes:</span>
                {intakes.filter((i) => i.programmeId === p.id).map((i) => (
                  <Link key={i.id} href={`/admin/intakes/${i.id}`} className="rounded bg-brand-soft px-2 py-0.5 text-brand hover:underline">
                    Starts {i.startDate} · fees and requirements
                  </Link>
                ))}
                <form action={saveIntake} className="flex items-center gap-2">
                  <input type="hidden" name="programmeId" value={p.id} />
                  <input type="hidden" name="back" value={back} />
                  <input name="startDate" type="date" required className="w-40" aria-label="Start date of new intake" />
                  <Button variant="ghost">Add intake</Button>
                </form>
              </div>
            </div>
          ))}
        </div>
        <form action={saveProgramme} className="mt-4 flex flex-col gap-3 rounded-lg bg-slate-50 p-3">
          <input type="hidden" name="universityId" value={u.id} />
          <input type="hidden" name="back" value={back} />
          <h3 className="font-medium">Add a programme</h3>
          <ProgrammeFields />
          <div><Button variant="ghost">Add programme</Button></div>
        </form>
      </Card>

      <Card title={`Scholarships (${scholarships.length})`}>
        <div className="flex flex-col gap-3">
          {scholarships.map((s) => (
            <Details key={s.id} summary={<span><b>{s.name}</b> <span className="text-sm text-slate-500">{s.conditions}</span></span>}>
              <form action={saveScholarship} className="flex flex-col gap-3">
                <input type="hidden" name="id" value={s.id} />
                <input type="hidden" name="back" value={back} />
                <ScholarshipFields s={s} />
                <div><Button>Save scholarship</Button></div>
              </form>
              <div className="mt-2"><DeleteButton action={deleteScholarship} id={s.id} back={back} label="Delete scholarship" /></div>
            </Details>
          ))}
        </div>
        <form action={saveScholarship} className="mt-4 flex flex-col gap-3 rounded-lg bg-slate-50 p-3">
          <input type="hidden" name="universityId" value={u.id} />
          <input type="hidden" name="back" value={back} />
          <h3 className="font-medium">Add a scholarship</h3>
          <ScholarshipFields />
          <div><Button variant="ghost">Add scholarship</Button></div>
        </form>
      </Card>

      <DeleteButton action={deleteUniversity} id={u.id} back={back} label="Delete this university and everything in it" />
    </>
  );
}
