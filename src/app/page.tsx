import Link from "next/link";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { Card } from "@/components/ui";
import { evaluateApplication } from "@/lib/applications";
import { loadProfileSnapshot, sectionCompletion } from "@/lib/profile";
import { requireStudent } from "@/lib/session";

const LABELS: Record<string, string> = {
  personal: "Personal details", education: "Education", languages: "Languages",
  activities: "Activities", essays: "Essays", recommendations: "Recommendations",
};

export default async function Home() {
  const me = await requireStudent();
  const profile = await loadProfileSnapshot(me.id);
  const sections = sectionCompletion(profile, !!me.firstName);
  const apps = await db
    .select({ id: schema.applications.id, programme: schema.programmes.name, university: schema.universities.name })
    .from(schema.applications)
    .innerJoin(schema.intakes, eq(schema.applications.intakeId, schema.intakes.id))
    .innerJoin(schema.programmes, eq(schema.intakes.programmeId, schema.programmes.id))
    .innerJoin(schema.universities, eq(schema.programmes.universityId, schema.universities.id))
    .where(eq(schema.applications.studentId, me.id));
  const summaries = await Promise.all(apps.map(async (a) => ({ ...a, s: await evaluateApplication(a.id) })));

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Hi{me.firstName ? ` ${me.preferredName ?? me.firstName}` : ""}</h1>
      <div className="grid gap-6 md:grid-cols-2">
        <Card title="Your common profile">
          <ul className="flex flex-col gap-2">
            {Object.entries(sections).map(([k, v]) => (
              <li key={k} className="flex items-center justify-between">
                <Link href={`/profile#${k}`} className="hover:underline">{LABELS[k]}</Link>
                <span className={`text-xs ${v === "complete" ? "text-green-700" : v === "in_progress" ? "text-amber-700" : "text-slate-400"}`}>
                  {v.replace("_", " ")}
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Your universities" aside={<Link href="/universities" className="text-sm text-brand hover:underline">Browse</Link>}>
          {summaries.length === 0 ? (
            <p className="text-sm text-slate-500">No universities yet. <Link href="/universities" className="text-brand underline">Add some</Link>.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {summaries.map((a) => (
                <li key={a.id}>
                  <Link href={`/my-list/${a.id}`} className="font-medium hover:underline">{a.university}</Link>
                  <div className="text-xs text-slate-500">{a.programme}</div>
                  <div className="text-xs">
                    <span className="text-green-700">{a.s.metCount} met</span> ·{" "}
                    <span className="text-amber-700">{a.s.outstandingCount} outstanding</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
