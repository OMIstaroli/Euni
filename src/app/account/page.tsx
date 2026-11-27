import { Button, Card, Field } from "@/components/ui";
import { requireStudent } from "@/lib/session";
import { deleteAccountAction } from "../actions";

export const metadata = { title: "Account · Euni" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const me = await requireStudent({ allowNotOnboarded: true });
  const { error } = await searchParams;
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-bold">Your account</h1>
      <Card title="Download your data">
        <p className="mb-3 text-sm text-slate-600">Everything Euni holds about you, as a JSON file.</p>
        <a href="/account/export" className="inline-block rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100">Download my data</a>
      </Card>
      <Card title="Delete your account">
        <form action={deleteAccountAction} className="flex flex-col gap-3">
          {error && <p role="alert" className="rounded bg-red-50 p-2 text-sm text-red-800">{error}</p>}
          <p className="text-sm text-slate-600">This permanently deletes your profile, your list, your documents and letters for {me.email}. It can&apos;t be undone.</p>
          <Field label="Type DELETE to confirm"><input name="confirm" autoComplete="off" /></Field>
          <div><Button variant="danger">Delete my account</Button></div>
        </form>
      </Card>
    </div>
  );
}
