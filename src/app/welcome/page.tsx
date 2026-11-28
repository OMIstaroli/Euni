import Link from "next/link";
import { redirect } from "next/navigation";
import { Button, Card, Field } from "@/components/ui";
import { COUNTRIES } from "@/lib/countries";
import { isOnboarded, MIN_AGE, requireStudent } from "@/lib/session";
import { welcomeAction } from "../actions";

export const metadata = { title: "Welcome · Euni" };

export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const me = await requireStudent({ allowNotOnboarded: true });
  if (await isOnboarded(me.id, me.birthDate)) redirect("/");
  const { error } = await searchParams;
  const options = COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>);
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-2 text-2xl font-bold">Welcome to Euni</h1>
      <p className="mb-6 text-slate-600">Three quick questions before you start. Euni is for students aged {MIN_AGE} and over.</p>
      <Card>
        <form action={welcomeAction} className="flex flex-col gap-4">
          {error && <p role="alert" className="rounded bg-red-50 p-2 text-sm text-red-800">{error}</p>}
          <Field label="Date of birth"><input name="birthDate" type="date" required /></Field>
          <Field label="Country you live in">
            <select name="residenceCountry" required defaultValue="" autoComplete="country"><option value="" disabled>Choose a country</option>{options}</select>
          </Field>
          <Field label="Your citizenship">
            <select name="citizenship1" required defaultValue=""><option value="" disabled>Choose a country</option>{options}</select>
          </Field>
          <Field label="Second citizenship (if you have one)">
            <select name="citizenship2" defaultValue=""><option value="">None</option>{options}</select>
          </Field>
          <label className="flex items-start gap-2 font-normal">
            <input type="checkbox" name="terms" className="mt-1 w-auto" required />
            <span>I agree to the terms and have read the <Link href="/privacy" className="text-brand underline">privacy notice</Link>.</span>
          </label>
          <Button>Continue</Button>
        </form>
      </Card>
    </div>
  );
}
