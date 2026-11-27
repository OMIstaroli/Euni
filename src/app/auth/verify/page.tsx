import { Button, Card } from "@/components/ui";
import { verifyAction } from "../../actions";

export const metadata = { title: "Sign in · Euni" };

/** A button instead of signing in on page load, so email link scanners can't use up the link. */
export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-6 text-2xl font-bold">Sign in to Euni</h1>
      <Card>
        <form action={verifyAction} className="flex flex-col gap-4">
          <input type="hidden" name="token" value={token ?? ""} />
          <p>Press the button to finish signing in.</p>
          <Button>Sign in</Button>
        </form>
      </Card>
    </div>
  );
}
