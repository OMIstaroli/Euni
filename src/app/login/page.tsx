import { redirect } from "next/navigation";
import { Button, Card, Field } from "@/components/ui";
import { currentStudent } from "@/lib/session";
import { signInAction } from "../actions";

export const metadata = { title: "Sign in · Euni" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ sent?: string; dev?: string; error?: string; deleted?: string }> }) {
  if (await currentStudent()) redirect("/");
  const { sent, dev, error, deleted } = await searchParams;
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-6 text-2xl font-bold">Sign in to Euni</h1>
      {deleted && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">Your account and all your data have been deleted.</p>}
      <Card>
        {sent ? (
          <div className="flex flex-col gap-3" role="status">
            <p className="font-medium">Check your email</p>
            <p className="text-sm text-slate-600">We sent you a sign-in link. It works once and expires in 15 minutes.</p>
            {dev && (
              <p className="rounded bg-amber-50 p-2 text-xs text-amber-800">
                Development only (no email service set up): <a className="break-all underline" href={dev}>open the sign-in link</a>
              </p>
            )}
          </div>
        ) : (
          <form action={signInAction} className="flex flex-col gap-4">
            {error && <p role="alert" className="rounded bg-red-50 p-2 text-sm text-red-800">{error}</p>}
            <Field label="Email address">
              <input name="email" type="email" required autoComplete="email" />
            </Field>
            <Button>Email me a sign-in link</Button>
            <p className="text-xs text-slate-500">No password needed. New here? The same link creates your account.</p>
            <p className="text-sm"><a href="/universities" className="text-brand underline">Browse universities without signing in</a></p>
          </form>
        )}
      </Card>
    </div>
  );
}
