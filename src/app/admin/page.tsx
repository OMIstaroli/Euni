import Link from "next/link";
import { asc, count, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { Button, Card, Field } from "@/components/ui";
import { COUNTRY_NAMES } from "@/lib/labels";
import { saveUniversity } from "./actions";
import { COUNTRY_OPTIONS, ErrorBanner, Grid, SourceFields } from "./ui";

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const unis = await db
    .select({ u: schema.universities, programmes: count(schema.programmes.id) })
    .from(schema.universities)
    .leftJoin(schema.programmes, eq(schema.programmes.universityId, schema.universities.id))
    .groupBy(schema.universities.id)
    .orderBy(asc(schema.universities.country), asc(schema.universities.name));

  return (
    <>
      <h1 className="text-2xl font-bold">Universities ({unis.length})</h1>
      <ErrorBanner error={error} />
      <Card>
        <table className="w-full text-left text-sm">
          <thead className="text-slate-500"><tr><th className="py-2">University</th><th>Country</th><th>Programmes</th><th>Last checked</th></tr></thead>
          <tbody>
            {unis.map(({ u, programmes }) => (
              <tr key={u.id} className="border-t border-slate-100">
                <td className="py-2"><Link href={`/admin/universities/${u.id}`} className="font-medium text-brand hover:underline">{u.name}</Link></td>
                <td>{COUNTRY_NAMES[u.country] ?? u.country}</td>
                <td>{programmes}</td>
                <td>{u.verifiedAt ?? <span className="text-amber-700">Never</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card title="Add a university">
        <form action={saveUniversity} className="flex flex-col gap-3">
          <input type="hidden" name="back" value="/admin" />
          <Grid>
            <Field label="Name in English"><input name="name" required /></Field>
            <Field label="Name in local language"><input name="localName" /></Field>
            <Field label="Country">
              <select name="country">{COUNTRY_OPTIONS.map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select>
            </Field>
            <Field label="City"><input name="city" required /></Field>
            <Field label="Website"><input name="website" type="url" placeholder="https://" /></Field>
            <Field label="Where students apply"><input name="applicationPortal" placeholder="Studielink, CAO, Universitaly..." /></Field>
            <SourceFields />
          </Grid>
          <div><Button>Add university</Button></div>
        </form>
      </Card>
    </>
  );
}
