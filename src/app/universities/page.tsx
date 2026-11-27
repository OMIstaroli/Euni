import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { Button, Card, Unverified } from "@/components/ui";
import { EU_EEA } from "@/engine";
import { COUNTRY_NAMES, SELECTION_LABELS, feeCategoryFor } from "@/lib/labels";
import { requireStudent } from "@/lib/session";
import { addToList } from "../actions";

const money = (n: number, c = "EUR") => (n === 0 ? "Free" : new Intl.NumberFormat("en-GB", { style: "currency", currency: c, maximumFractionDigits: 0 }).format(n));

export default async function UniversitiesPage({ searchParams }: { searchParams: Promise<{ country?: string }> }) {
  const me = await requireStudent();
  const { country } = await searchParams;
  const rows = await db
    .select({
      uni: schema.universities, programme: schema.programmes, intake: schema.intakes,
    })
    .from(schema.intakes)
    .innerJoin(schema.programmes, eq(schema.intakes.programmeId, schema.programmes.id))
    .innerJoin(schema.universities, eq(schema.programmes.universityId, schema.universities.id))
    .where(country ? eq(schema.universities.country, country) : undefined)
    .orderBy(asc(schema.universities.country), asc(schema.universities.name));
  const [fees, scholarships, mine] = await Promise.all([
    db.select().from(schema.tuitionFees),
    db.select().from(schema.scholarships),
    db.select({ intakeId: schema.applications.intakeId, id: schema.applications.id }).from(schema.applications).where(eq(schema.applications.studentId, me.id)),
  ]);
  const onList = new Map(mine.map((m) => [m.intakeId, m.id]));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Universities</h1>
        <nav className="flex gap-1 text-sm">
          <a href="/universities" className={`rounded px-2 py-1 ${!country ? "bg-brand text-white" : "hover:bg-slate-100"}`}>All</a>
          {Object.entries(COUNTRY_NAMES).map(([code, name]) => (
            <a key={code} href={`/universities?country=${code}`} className={`rounded px-2 py-1 ${country === code ? "bg-brand text-white" : "hover:bg-slate-100"}`}>{name}</a>
          ))}
        </nav>
      </div>
      <p className="-mt-4 text-sm text-amber-700">Pilot catalogue with sample figures. Every fact will carry a source and a verified date before launch.</p>

      {rows.map(({ uni, programme, intake }) => {
        const cat = feeCategoryFor(me.citizenships, uni.country, EU_EEA);
        const fee = fees.find((f) => f.intakeId === intake.id && f.feeCategory === cat)
          ?? fees.find((f) => f.intakeId === intake.id && f.feeCategory === "eu_eea" && cat === "national");
        const sch = scholarships.filter((s) => s.universityId === uni.id);
        const appId = onList.get(intake.id);
        return (
          <Card key={intake.id}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-xs uppercase tracking-wide text-slate-500">{uni.city}, {COUNTRY_NAMES[uni.country] ?? uni.country}</div>
                <h2 className="text-lg font-semibold">{uni.name}</h2>
                <div className="text-slate-700">{programme.name}</div>
                <div className="mt-1 text-xs text-slate-500">
                  Taught in {programme.teachingLanguages.join(", ")} · {programme.durationYears} years · {programme.ects} ECTS · apply via {uni.applicationPortal}
                </div>
              </div>
              {appId ? (
                <a href={`/my-list/${appId}`} className="rounded-md bg-green-100 px-3 py-1.5 text-sm font-medium text-green-800">On your list</a>
              ) : (
                <form action={addToList}><input type="hidden" name="intakeId" value={intake.id} /><Button>Add to my list</Button></form>
              )}
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
              <div><dt className="text-slate-500">Tuition for you</dt><dd className="font-medium">{fee ? `${money(fee.amount, fee.currency)} / ${fee.period}` : "Unknown"}</dd><dd className="text-xs text-slate-500">{cat.replace("_", "/").toUpperCase()} rate</dd></div>
              <div><dt className="text-slate-500">Selection</dt><dd className="font-medium">{SELECTION_LABELS[programme.selectionType ?? ""] ?? "Unknown"}</dd>{programme.places && <dd className="text-xs text-slate-500">{programme.places} places</dd>}</div>
              <div><dt className="text-slate-500">Deadline</dt><dd className="font-medium">{intake.applicationCloses ?? "Unknown"}</dd><dd className="text-xs text-slate-500">Starts {intake.startDate}</dd></div>
              <div><dt className="text-slate-500">Scholarships</dt>{sch.map((s) => <dd key={s.id} className="text-xs"><b>{s.name}</b>: {s.conditions}</dd>)}</div>
            </dl>
            <div className="mt-3">{!uni.verifiedAt && <Unverified />}</div>
          </Card>
        );
      })}
    </div>
  );
}
