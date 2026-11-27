import { Button, Card, Field } from "@/components/ui";
import { signInAction } from "../actions";

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md">
      <Card title="Sign in to Euni">
        <form action={signInAction} className="flex flex-col gap-4">
          <Field label="Email">
            <input name="email" type="email" required placeholder="you@example.com" />
          </Field>
          <Button>Continue</Button>
          <p className="text-xs text-amber-700">
            Development sign-in: no password or email check. Real sign-in (magic link) comes before the pilot.
          </p>
        </form>
      </Card>
    </div>
  );
}
