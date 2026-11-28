import { asc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { Card } from "@/components/ui";
import { Sources } from "@/components/comparison";
import { COMPARISON_ROWS, isMissing, rowValue } from "@/lib/comparison";
import { COUNTRY_NAMES } from "@/lib/labels";
import { currentStudent } from "@/lib/session";

export const metadata = { title: "Compare universities · Euni" };
const MAX = 4;

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ u?: string | string[] }> }) {
  const me = await currentStudent(); // public page
  const { u } = await searchParams;
  const all = await db
    .select({ id: schema.universities.id, name: schema.universities.name, country: schema.universities.country })
    .from(schema.universities)
    .orderBy(asc(schema.universities.country), asc(schema.universities.name));

  let ids = (Array.isArray(u) ? u : u ? [u] : []).filter((x) => all.some((a) => a.id === x));
  if (!ids.length) {
    // Default: the universities on the student's list, else the first few.
    const mine = !me ? [] : await db
      .selectDistinct({ id: schema.programmes.universityId })
      .from(schema.applications)
      .innerJoin(schema.intakes, eq(schema.applications.intakeId, schema.intakes.id))
      .innerJoin(schema.programmes, eq(schema.intakes.programmeId, schema.programmes.id))
      .where(eq(schema.applications.studentId, me.id));
    ids = mine.length ? mine.map((m) => m.id) : all.slice(0, 3).map((a) => a.id);
  }
  ids = ids.slice(0, MAX);
  const unis = ids.length ? await db.select().from(schema.universities).where(inArray(schema.universities.id, ids)) : [];
  const cols = ids.map((id) => unis.find((x) => x.id === id)!).filter(Boolean);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Compare universities</h1>

      <Card>
        <form method="get" className="flex flex-col gap-3">
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-700">Choose up to {MAX} universities</legend>
            <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2 md:grid-cols-3">
              {all.map((a) => (
                <label key={a.id} className="flex items-center gap-2 font-normal">
                  <input type="checkbox" name="u" value={a.id} defaultChecked={ids.includes(a.id)} className="w-auto" />
                  {a.name} <span className="text-xs text-slate-600">{a.country}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div><button className="rounded-md bg-brand px-3 py-1.5 text-sm font-medium text-white">Compare</button></div>
        </form>
      </Card>

      {cols.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <caption className="sr-only">Comparison of {cols.map((c) => c.name).join(", ")}</caption>
            <thead>
              <tr className="border-b border-slate-200 align-top">
                <th scope="col" className="sticky left-0 w-48 bg-white p-3 font-medium text-slate-600">Row</th>
                {cols.map((c) => (
                  <th key={c.id} scope="col" className="p-3">
                    <div className="font-semibold">{c.name}</div>
                    <div className="text-xs font-normal text-slate-600">{c.city}, {COUNTRY_NAMES[c.country] ?? c.country}</div>
                    {c.comparisonProfile?.substitute_programme && (
                      <div className="mt-1 rounded bg-amber-50 px-1.5 py-0.5 text-xs font-normal text-amber-900">Nearest programme shown</div>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARISON_ROWS.map(([k, label]) => (
                <tr key={k} className="border-b border-slate-100 align-top last:border-0">
                  <th scope="row" className="sticky left-0 bg-white p-3 font-medium text-slate-700">{label}</th>
                  {cols.map((c) => {
                    const v = rowValue(c.comparisonProfile, k);
                    return <td key={c.id} className={`p-3 ${isMissing(v) ? "text-slate-500" : ""}`}>{v}</td>;
                  })}
                </tr>
              ))}
              <tr className="align-top">
                <th scope="row" className="sticky left-0 bg-white p-3 font-medium text-slate-700">Sources</th>
                {cols.map((c) => <td key={c.id} className="p-3">{c.comparisonProfile ? <Sources profile={c.comparisonProfile} /> : "Not published"}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
