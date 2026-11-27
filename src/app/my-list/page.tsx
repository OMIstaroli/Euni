import Link from "next/link";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { Card } from "@/components/ui";
import { evaluateApplication } from "@/lib/applications";
import { requireStudent } from "@/lib/session";

export default async function MyListPage() {
  const me = await requireStudent();
  const apps = await db
    .select({ id: schema.applications.id, state: schema.applications.submissionState, deadline: schema.intakes.applicationCloses, programme: schema.programmes.name, university: schema.universities.name })
    .from(schema.applications)
    .innerJoin(schema.intakes, eq(schema.applications.intakeId, schema.intakes.id))
    .innerJoin(schema.programmes, eq(schema.intakes.programmeId, schema.programmes.id))
    .innerJoin(schema.universities, eq(schema.programmes.universityId, schema.universities.id))
    .where(eq(schema.applications.studentId, me.id));
  const rows = await Promise.all(apps.map(async (a) => ({ ...a, s: await evaluateApplication(a.id) })));
  rows.sort((a, b) => (a.deadline ?? "").localeCompare(b.deadline ?? ""));

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">My list</h1>
      {rows.length === 0 && <p className="text-slate-500">Nothing yet. <Link className="text-brand underline" href="/universities">Browse universities</Link>.</p>}
      {rows.map((a) => {
        const total = a.s.metCount + a.s.outstandingCount;
        const pct = total ? Math.round((a.s.metCount / total) * 100) : 0;
        return (
          <Link key={a.id} href={`/my-list/${a.id}`}>
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold">{a.university}</div>
                  <div className="text-sm text-slate-600">{a.programme}</div>
                  <div className="text-xs text-slate-500">Deadline {a.deadline ?? "unknown"} · {a.state.replace("_", " ")}</div>
                </div>
                <div className="w-56">
                  <div className="mb-1 flex justify-between text-xs"><span className="text-green-700">{a.s.metCount} met</span><span className="text-amber-700">{a.s.outstandingCount} outstanding</span></div>
                  <div className="h-2 rounded bg-slate-200"><div className="h-2 rounded bg-green-500" style={{ width: `${pct}%` }} /></div>
                  {a.s.ready && <div className="mt-1 text-xs font-medium text-green-700">Ready to submit on the portal</div>}
                </div>
              </div>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}
