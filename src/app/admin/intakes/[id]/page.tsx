import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { Button, Card, Field } from "@/components/ui";
import { RuleFields } from "@/components/rule-fields";
import { QUALIFICATION_LABELS } from "@/lib/labels";
import { describeRule, QUALIFICATION_TYPES, RULE_TYPE_LABELS } from "@/lib/rule-form";
import { addFee, deleteFee, deleteIntake, deleteRequirement, saveIntake, saveRequirement } from "../../actions";
import { Checked, DeleteButton, Details, ErrorBanner, Grid, SourceFields } from "../../ui";

type Req = typeof schema.requirements.$inferSelect;

const OP_LABEL: Record<string, string> = { ALL: "All of these", ANY: "Any one of these", AT_LEAST: "At least n of these" };

function appliesSummary(r: Req) {
  const a = r.appliesTo;
  if (!a) return null;
  const parts = [];
  if (a.citizenshipNotIn) parts.push("non-EU students");
  if (a.citizenshipIn) parts.push("EU students");
  if (a.qualificationType) parts.push(`holders of ${a.qualificationType.map((q) => QUALIFICATION_LABELS[q]).join(", ")}`);
  return `Only for ${parts.join(" and ")}`;
}

function CommonFields({ r, groups }: { r?: Req; groups: Req[] }) {
  return (
    <Grid>
      <Field label="Label students see"><input name="label" defaultValue={r?.label ?? ""} required placeholder="English at B2" /></Field>
      <Field label="Inside group">
        <select name="parentId" defaultValue={r?.parentId ?? ""}>
          <option value="">Top level</option>
          {groups.filter((g) => g.id !== r?.id).map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
        </select>
      </Field>
      <Field label="Order (lower shows first)"><input name="sortOrder" type="number" defaultValue={r?.sortOrder ?? 0} /></Field>
      <label className="flex items-center gap-2 pt-6"><input type="checkbox" name="mandatory" className="w-auto" defaultChecked={r ? r.mandatory : true} /> Mandatory (untick for "recommended")</label>
      <SourceFields sourceUrl={r?.sourceUrl} verifiedAt={r?.verifiedAt} />
    </Grid>
  );
}

function AppliesToFields({ r }: { r?: Req }) {
  const a = r?.appliesTo;
  return (
    <div className="rounded-md bg-slate-50 p-3 text-sm">
      <div className="mb-1 font-medium">Only applies to (leave empty for everyone)</div>
      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2 font-normal"><input type="checkbox" name="onlyNonEu" className="w-auto" defaultChecked={!!a?.citizenshipNotIn} /> Non-EU students</label>
        <label className="flex items-center gap-2 font-normal"><input type="checkbox" name="onlyEu" className="w-auto" defaultChecked={!!a?.citizenshipIn} /> EU students</label>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1 md:grid-cols-4">
        {QUALIFICATION_TYPES.map((q) => (
          <label key={q} className="flex items-center gap-2 font-normal"><input type="checkbox" name={`only_${q}`} className="w-auto" defaultChecked={a?.qualificationType?.includes(q)} /> {QUALIFICATION_LABELS[q]}</label>
        ))}
      </div>
    </div>
  );
}

function RuleForm({ intakeId, back, groups, r }: { intakeId: string; back: string; groups: Req[]; r?: Req }) {
  return (
    <form action={saveRequirement} className="flex flex-col gap-3">
      {r && <input type="hidden" name="id" value={r.id} />}
      <input type="hidden" name="intakeId" value={intakeId} />
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="kind" value="rule" />
      <CommonFields r={r} groups={groups} />
      <RuleFields initial={r?.rule ?? undefined} />
      <AppliesToFields r={r} />
      <div><Button variant={r ? "primary" : "ghost"}>{r ? "Save requirement" : "Add requirement"}</Button></div>
    </form>
  );
}

function GroupForm({ intakeId, back, groups, r }: { intakeId: string; back: string; groups: Req[]; r?: Req }) {
  return (
    <form action={saveRequirement} className="flex flex-col gap-3">
      {r && <input type="hidden" name="id" value={r.id} />}
      <input type="hidden" name="intakeId" value={intakeId} />
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="kind" value="group" />
      <CommonFields r={r} groups={groups} />
      <Grid>
        <Field label="Students must meet">
          <select name="op" defaultValue={r?.op ?? "ANY"}>{Object.entries(OP_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </Field>
        <Field label='n (for "at least n")'><input name="n" type="number" defaultValue={r?.n ?? ""} /></Field>
      </Grid>
      <div><Button variant={r ? "primary" : "ghost"}>{r ? "Save group" : "Add group"}</Button></div>
    </form>
  );
}

function Tree({ rows, parentId, ctx }: { rows: Req[]; parentId: string | null; ctx: { intakeId: string; back: string; groups: Req[] } }) {
  const kids = rows.filter((r) => (r.parentId ?? null) === parentId);
  if (!kids.length) return null;
  return (
    <ul className={`flex flex-col gap-2 ${parentId ? "ml-6 border-l-2 border-brand-soft pl-3" : ""}`}>
      {kids.map((r) => (
        <li key={r.id} className="flex flex-col gap-2">
          <Details
            summary={
              <span className="flex flex-col">
                <span className="font-medium">
                  {r.label}
                  {!r.mandatory && <span className="ml-2 text-xs text-slate-500">recommended</span>}
                  {r.kind === "group" && <span className="ml-2 rounded bg-brand-soft px-1.5 text-xs text-brand">{r.op === "AT_LEAST" ? `At least ${r.n} of these` : OP_LABEL[r.op ?? "ALL"]}</span>}
                </span>
                {r.rule && <span className="text-xs text-slate-500">{RULE_TYPE_LABELS[r.rule.type]}: {describeRule(r.rule)}</span>}
                {appliesSummary(r) && <span className="text-xs text-amber-700">{appliesSummary(r)}</span>}
              </span>
            }
          >
            {r.kind === "group" ? <GroupForm {...ctx} r={r} /> : <RuleForm {...ctx} r={r} />}
            <div className="mt-2"><DeleteButton action={deleteRequirement} id={r.id} back={ctx.back} label={r.kind === "group" ? "Delete group and everything inside" : "Delete requirement"} /></div>
          </Details>
          <Tree rows={rows} parentId={r.id} ctx={ctx} />
        </li>
      ))}
    </ul>
  );
}

const FEE_LABEL: Record<string, string> = { national: "Home country students", eu_eea: "EU / EEA students", non_eu: "Non-EU students", all: "All students" };

export default async function AdminIntake({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const back = `/admin/intakes/${id}`;
  const [row] = await db
    .select({ intake: schema.intakes, programme: schema.programmes, uni: schema.universities })
    .from(schema.intakes)
    .innerJoin(schema.programmes, eq(schema.intakes.programmeId, schema.programmes.id))
    .innerJoin(schema.universities, eq(schema.programmes.universityId, schema.universities.id))
    .where(eq(schema.intakes.id, id));
  if (!row) notFound();
  const { intake, programme, uni } = row;
  const [fees, reqs] = await Promise.all([
    db.select().from(schema.tuitionFees).where(eq(schema.tuitionFees.intakeId, id)),
    db.select().from(schema.requirements).where(eq(schema.requirements.intakeId, id)).orderBy(asc(schema.requirements.sortOrder)),
  ]);
  const groups = reqs.filter((r) => r.kind === "group");
  const ctx = { intakeId: id, back, groups };

  return (
    <>
      <div>
        <Link href={`/admin/universities/${uni.id}`} className="text-sm text-brand hover:underline">{uni.name}</Link>
        <h1 className="text-2xl font-bold">{programme.name}</h1>
        <div className="text-slate-600">{intake.label ?? `Intake starting ${intake.startDate}`}</div>
      </div>
      <ErrorBanner error={error} />

      <Card title="Dates and application route" aside={<Checked table="intake" id={intake.id} verifiedAt={intake.verifiedAt} back={back} />}>
        <form action={saveIntake} className="flex flex-col gap-3">
          <input type="hidden" name="id" value={intake.id} />
          <input type="hidden" name="back" value={back} />
          <Grid>
            <Field label="Intake name"><input name="label" defaultValue={intake.label ?? ""} placeholder="Entry 2027-28" /></Field>
            <Field label="Programme starts"><input name="startDate" type="date" defaultValue={intake.startDate ?? ""} /></Field>
            <Field label="Applications open"><input name="applicationOpens" type="date" defaultValue={intake.applicationOpens ?? ""} /></Field>
            <Field label="Applications close"><input name="applicationCloses" type="date" defaultValue={intake.applicationCloses ?? ""} /></Field>
            <Field label="How to apply"><input name="applicationRoute" defaultValue={intake.applicationRoute ?? ""} placeholder="Studielink, then university portal" /></Field>
            <Field label="Application fee (EUR)"><input name="applicationFee" type="number" defaultValue={intake.applicationFee ?? ""} /></Field>
            <SourceFields sourceUrl={intake.sourceUrl} verifiedAt={intake.verifiedAt} />
            <label className="flex items-center gap-2 pt-6 md:col-span-2"><input type="checkbox" name="requirementsComplete" className="w-auto" defaultChecked={intake.requirementsComplete} /> All requirements are entered (removes the &quot;partly entered&quot; warning for students)</label>
          </Grid>
          <div><Button>Save</Button></div>
        </form>
      </Card>

      <Card title="Tuition fees for this programme">
        <p className="mb-2 text-sm text-slate-600">Only if it differs from the university-wide fee set on the university page.</p>
        <ul className="mb-3">
          {fees.map((f) => (
            <li key={f.id} className="flex items-center justify-between border-b border-slate-100 py-2 text-sm last:border-0">
              <span><b>{FEE_LABEL[f.feeCategory] ?? f.feeCategory}</b>: {f.amount} {f.currency} per {f.period}{f.academicYear && ` (${f.academicYear})`}{f.note && ` · ${f.note}`}{f.sourceUrl && <> · <a href={f.sourceUrl} className="text-brand underline">source</a></>}</span>
              <DeleteButton action={deleteFee} id={f.id} back={back} />
            </li>
          ))}
        </ul>
        <form action={addFee} className="flex flex-col gap-3 rounded-lg bg-slate-50 p-3">
          <input type="hidden" name="intakeId" value={id} />
          <input type="hidden" name="back" value={back} />
          <Grid>
            <Field label="For">
              <select name="feeCategory">{Object.entries(FEE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            </Field>
            <Field label="Amount (0 if free)"><input name="amount" type="number" step="0.01" required /></Field>
            <Field label="Per"><select name="period"><option value="year">Year</option><option value="programme">Whole programme</option></select></Field>
            <Field label="Academic year"><input name="academicYear" placeholder="2027-28" /></Field>
            <Field label="Note"><input name="note" /></Field>
            <SourceFields />
          </Grid>
          <div><Button variant="ghost">Add fee</Button></div>
        </form>
      </Card>

      <Card title={`Requirements (${reqs.filter((r) => r.kind === "rule").length})`}>
        <p className="mb-3 text-sm text-slate-500">Students must meet everything at the top level. Use a group for alternatives, for example &quot;IB 34 points OR A levels AAA&quot;.</p>
        <Tree rows={reqs} parentId={null} ctx={ctx} />
        {!reqs.length && <p className="text-sm text-slate-500">No requirements yet.</p>}
        <div className="mt-4 grid gap-4 md:grid-cols-1">
          <div className="rounded-lg bg-slate-50 p-3">
            <h3 className="mb-2 font-medium">Add a requirement</h3>
            <RuleForm {...ctx} />
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <h3 className="mb-2 font-medium">Add a group of alternatives</h3>
            <GroupForm {...ctx} />
          </div>
        </div>
      </Card>

      <DeleteButton action={deleteIntake} id={intake.id} back={back} label="Delete this intake" extra={{ after: `/admin/universities/${uni.id}` }} />
    </>
  );
}
