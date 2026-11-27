import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { Button, Card, StatusBadge } from "@/components/ui";
import type { NodeResult } from "@/engine";
import { ComparisonList } from "@/components/comparison";
import { RequirementsProfile } from "@/components/requirements-profile";
import { evaluateApplication } from "@/lib/applications";
import { requireStudent } from "@/lib/session";
import { removeFromList, setSubmissionState, toggleConfirmAction } from "../../actions";

const CONFIRMABLE = new Set(["needs_review"]);

function Item({ r, applicationId, depth = 0 }: { r: NodeResult; applicationId: string; depth?: number }) {
  if (r.bucket === "hidden" && depth > 0) return null;
  const confirmedByStudent = r.status === "met" && r.reason.endsWith("confirmed by you");
  return (
    <li className={`flex flex-col gap-1 py-3 ${depth ? "ml-5 border-l border-slate-200 pl-3" : "border-b border-slate-100 last:border-0"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{r.label}</span>
        <StatusBadge status={r.status} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
        <span>{r.reason}</span>
        <span className="flex gap-2">
          {r.fixIn && r.fixIn !== "application" && (
            <Link href={`/profile#${r.fixIn}`} className="text-brand hover:underline">Go to profile</Link>
          )}
          {(CONFIRMABLE.has(r.status) || confirmedByStudent) && (
            <form action={toggleConfirmAction}>
              <input type="hidden" name="applicationId" value={applicationId} />
              <input type="hidden" name="requirementId" value={r.id} />
              <Button variant="ghost">{confirmedByStudent ? "Undo" : "Mark as done"}</Button>
            </form>
          )}
        </span>
      </div>
      {r.children && (
        <ul>{r.children.map((c) => <Item key={c.id} r={c} applicationId={applicationId} depth={depth + 1} />)}</ul>
      )}
    </li>
  );
}

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStudent();
  const { id } = await params;
  const [row] = await db
    .select({ app: schema.applications, intake: schema.intakes, programme: schema.programmes, uni: schema.universities })
    .from(schema.applications)
    .innerJoin(schema.intakes, eq(schema.applications.intakeId, schema.intakes.id))
    .innerJoin(schema.programmes, eq(schema.intakes.programmeId, schema.programmes.id))
    .innerJoin(schema.universities, eq(schema.programmes.universityId, schema.universities.id))
    .where(and(eq(schema.applications.id, id), eq(schema.applications.studentId, me.id)));
  if (!row) notFound();

  const s = await evaluateApplication(id);
  const items = s.root.children ?? [];
  const outstanding = items.filter((r) => r.bucket === "outstanding" && r.mandatory);
  const met = items.filter((r) => r.bucket === "met" && r.mandatory);
  const optional = items.filter((r) => r.bucket !== "hidden" && !r.mandatory);
  const hidden = items.filter((r) => r.bucket === "hidden");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/my-list" className="text-sm text-brand hover:underline">My list</Link>
        <h1 className="text-2xl font-bold">{row.uni.name}</h1>
        <div className="text-slate-600">{row.programme.name}</div>
        <div className="text-sm text-slate-600">{row.intake.label ? `${row.intake.label} · ` : ""}Deadline {row.intake.applicationCloses ?? "not entered yet"} · submit on {row.uni.applicationPortal}</div>
      </div>

      {!row.intake.requirementsComplete && (
        <p role="note" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          We have only entered some of this programme&apos;s requirements so far. Check the full list on the{" "}
          {row.uni.website ? <a href={row.uni.website} className="underline">university website</a> : "university website"} before you apply.
        </p>
      )}
      {(row.uni.comparisonProfile || row.uni.requirementsProfile) && (
        <Card title="What the university asks for">
          {row.uni.comparisonProfile ? <ComparisonList profile={row.uni.comparisonProfile} /> : <RequirementsProfile profile={row.uni.requirementsProfile} />}
        </Card>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        <Card><div className="text-3xl font-bold text-amber-700">{outstanding.length}</div><div className="text-sm">outstanding</div></Card>
        <Card><div className="text-3xl font-bold text-green-700">{met.length}</div><div className="text-sm">met</div></Card>
        <Card>
          <form action={setSubmissionState} className="flex flex-col gap-2">
            <input type="hidden" name="applicationId" value={id} />
            <label htmlFor="state">Where are you with this application?</label>
            <select id="state" name="state" defaultValue={row.app.submissionState}>
              <option value="not_started">Not started</option><option value="in_progress">In progress</option>
              <option value="ready">Ready</option><option value="submitted">Submitted on the portal</option><option value="decision">Decision received</option>
            </select>
            <Button variant="ghost">Update</Button>
          </form>
        </Card>
      </div>

      <Card title="Outstanding">
        {outstanding.length ? <ul>{outstanding.map((r) => <Item key={r.id} r={r} applicationId={id} />)}</ul> : <p className="text-sm text-green-700">Nothing outstanding. Submit on {row.uni.applicationPortal}.</p>}
      </Card>
      <Card title="Met">
        {met.length ? <ul>{met.map((r) => <Item key={r.id} r={r} applicationId={id} />)}</ul> : <p className="text-sm text-slate-500">Nothing met yet.</p>}
      </Card>
      {optional.length > 0 && (
        <Card title="Optional">
          <ul>{optional.map((r) => <Item key={r.id} r={r} applicationId={id} />)}</ul>
        </Card>
      )}
      {hidden.length > 0 && (
        <p className="text-xs text-slate-500">Not applicable to you: {hidden.map((r) => r.label).join(", ")}.</p>
      )}

      <form action={removeFromList}>
        <input type="hidden" name="applicationId" value={id} />
        <Button variant="danger">Remove from my list</Button>
      </form>
    </div>
  );
}
