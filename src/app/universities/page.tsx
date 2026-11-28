import { asc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { Button, Card, Unverified } from "@/components/ui";
import { EU_EEA } from "@/engine";
import { rowValue } from "@/lib/comparison";
import { COUNTRY_NAMES, SELECTION_LABELS, feeCategoryFor, feeFor, shortDate } from "@/lib/labels";
import { currentStudent } from "@/lib/session";
import { ComparisonList } from "@/components/comparison";
import { RequirementsProfile } from "@/components/requirements-profile";
import { addToList } from "../actions";

const money = (n: number, c = "EUR") =>
  n === 0 ? "Free" : new Intl.NumberFormat("en-GB", { style: "currency", currency: c, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
const CAT_LABEL = { national: "home student rate", eu_eea: "EU/EEA rate", non_eu: "non-EU rate" };

export default async function UniversitiesPage({ searchParams }: { searchParams: Promise<{ country?: string }> }) {
  // Public page: anyone can browse. Signed-in students see their own fee rate and can add to their list.
  const me = await currentStudent();
  const { country } = await searchParams;
  const unis = await db
    .select()
    .from(schema.universities)
    .where(country ? eq(schema.universities.country, country) : undefined)
    .orderBy(asc(schema.universities.country), asc(schema.universities.name));
  const ids = unis.map((u) => u.id);
  const allCountries = await db.selectDistinct({ country: schema.universities.country }).from(schema.universities);
  const [programmes, fees, scholarships, mine] = await Promise.all([
    ids.length
      ? db.select({ p: schema.programmes, i: schema.intakes }).from(schema.programmes)
          .leftJoin(schema.intakes, eq(schema.intakes.programmeId, schema.programmes.id))
          .where(inArray(schema.programmes.universityId, ids)).orderBy(asc(schema.programmes.name))
      : [],
    db.select().from(schema.tuitionFees),
    ids.length ? db.select().from(schema.scholarships).where(inArray(schema.scholarships.universityId, ids)) : [],
    me ? db.select({ intakeId: schema.applications.intakeId, id: schema.applications.id }).from(schema.applications).where(eq(schema.applications.studentId, me.id)) : [],
  ]);
  const onList = new Map(mine.map((m) => [m.intakeId, m.id]));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Universities</h1>
        <nav aria-label="Filter by country" className="flex flex-wrap gap-1 text-sm">
          <a href="/universities" aria-current={!country ? "page" : undefined} className={`rounded px-2 py-1 ${!country ? "bg-brand text-white" : "hover:bg-slate-100"}`}>All</a>
          {[...new Set(allCountries.map((c) => c.country))].map((code) => [code, COUNTRY_NAMES[code] ?? code]).sort((a, b) => a[1].localeCompare(b[1])).map(([code, name]) => (
            <a key={code} href={`/universities?country=${code}`} aria-current={country === code ? "page" : undefined} className={`rounded px-2 py-1 ${country === code ? "bg-brand text-white" : "hover:bg-slate-100"}`}>{name}</a>
          ))}
        </nav>
      </div>
      <p className="-mt-4 text-sm text-slate-600">
        {me ? "Fees are shown for your citizenship." : <>Fees shown are the EU/EEA rate. <a href="/login" className="text-brand underline">Sign in</a> to see your own rate and build your list.</>} No university publishes an admission rate, so we show how selection works instead.
      </p>

      {unis.map((u) => {
        const cat = me ? feeCategoryFor(me.citizenships, u.country, EU_EEA) : "eu_eea";
        const uniFee = feeFor(fees, cat, null, u.id);
        const progs = programmes.filter((x) => x.p.universityId === u.id);
        const sch = scholarships.filter((s) => s.universityId === u.id);
        return (
          <Card key={u.id}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-xs uppercase tracking-wide text-slate-600">{u.city}, {COUNTRY_NAMES[u.country] ?? u.country}</div>
                <h2 className="text-lg font-semibold">{u.name}</h2>
                {u.localName && <div className="text-sm text-slate-600">{u.localName}</div>}
                <div className="mt-1 text-xs text-slate-600">
                  Apply via {u.applicationPortal ?? "the university"}{u.website && <> · <a href={u.website} className="text-brand underline">website</a></>}
                </div>
              </div>
              <div className="text-right text-sm">
                <div className="text-slate-600">{me ? "Tuition for you" : "Tuition"}</div>
                {uniFee ? (
                  <>
                    <div className="font-semibold">{`${money(uniFee.amount, uniFee.currency)} / ${uniFee.period}`}</div>
                    <div className="text-xs text-slate-600">{CAT_LABEL[cat]}{uniFee.academicYear && `, ${uniFee.academicYear}`}</div>
                  </>
                ) : (
                  <div className="max-w-xs text-sm">{rowValue(u.comparisonProfile, "tuition_per_year_eu_non_eu")}</div>
                )}
                {uniFee?.note && <div className="max-w-xs text-xs text-slate-600">{uniFee.note}</div>}
              </div>
            </div>

            {u.admissionSummary && <p className="mt-3 text-sm text-slate-700"><b>How admission works:</b> {u.admissionSummary}</p>}
            {(u.comparisonProfile || u.requirementsProfile) && (
              <details className="mt-2">
                <summary className="cursor-pointer text-sm font-medium text-brand">Admission requirements in detail</summary>
                <div className="mt-2">
                  {u.comparisonProfile ? <ComparisonList profile={u.comparisonProfile} /> : <RequirementsProfile profile={u.requirementsProfile} />}
                </div>
                <a href={`/compare?u=${u.id}`} className="mt-2 inline-block text-sm text-brand underline">Compare with other universities</a>
              </details>
            )}

            <h3 className="mt-4 text-sm font-semibold">English-taught bachelor programmes</h3>
            {progs.length === 0 ? (
              <p className="text-sm text-slate-600">Not entered yet. Check the university website.</p>
            ) : (
              <ul className="mt-1 divide-y divide-slate-100">
                {progs.map(({ p, i }) => {
                  const fee = i ? feeFor(fees, cat, i.id, u.id) : undefined;
                  const appId = i ? onList.get(i.id) : undefined;
                  return (
                    <li key={`${p.id}-${i?.id}`} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
                      <div>
                        <div className="font-medium">{p.name}{p.city && p.city !== u.city && <span className="font-normal text-slate-600"> ({p.city})</span>}</div>
                        <div className="text-xs text-slate-600">
                          {[
                            p.selectionType && (SELECTION_LABELS[p.selectionType] ?? p.selectionType),
                            p.places && `${p.places} places`,
                            p.durationYears && `${p.durationYears} years`,
                            i?.applicationCloses && `deadline ${shortDate(i.applicationCloses)}`,
                            fee && fee !== uniFee && `${money(fee.amount, fee.currency)} / ${fee.period}`,
                          ].filter(Boolean).join(" · ") || "Selection details on the university website"}
                        </div>
                        {p.notes && <div className="text-xs text-slate-600">{p.notes}</div>}
                      </div>
                      {i && !me && <a href="/login" className="rounded-md border border-slate-300 px-3 py-1.5 font-medium text-brand hover:bg-slate-50">Sign in to add</a>}
                      {i && me && (appId ? (
                        <a href={`/my-list/${appId}`} className="rounded-md bg-green-100 px-3 py-1.5 font-medium text-green-800">On your list</a>
                      ) : (
                        <form action={addToList}><input type="hidden" name="intakeId" value={i.id} /><Button>Add to my list</Button></form>
                      ))}
                    </li>
                  );
                })}
              </ul>
            )}

            {sch.length > 0 && (
              <>
                <h3 className="mt-4 text-sm font-semibold">Scholarships</h3>
                <ul className="mt-1 flex flex-col gap-1 text-sm">
                  {sch.map((s) => (
                    <li key={s.id}>
                      {s.link ? <a href={s.link} className="font-medium text-brand underline">{s.name}</a> : <b>{s.name}</b>}
                      {s.coverage && <> · {s.coverage.replace("_", " ")}</>}
                      {s.conditions && <span className="text-slate-600"> · {s.conditions}</span>}
                      {s.deadlineNote && <span className="text-slate-600"> · deadline {s.deadlineNote}</span>}
                    </li>
                  ))}
                </ul>
              </>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-600">
              {u.verifiedAt ? <span>Checked {shortDate(u.verifiedAt)}{u.sourceUrl && <> · <a href={u.sourceUrl} className="underline">source</a></>}</span> : <Unverified />}
              {u.dataGaps.length > 0 && <span>Still missing: {u.dataGaps.join(", ")}</span>}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
