import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { Button, Card, Field } from "@/components/ui";
import { hashToken } from "@/lib/tokens";
import { declineLetter, submitLetter } from "../actions";

export const metadata = { title: "Recommendation letter · Euni" };

export default async function RecommendPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ done?: string; error?: string }> }) {
  const { token } = await params;
  const { done, error } = await searchParams;

  if (done) {
    return (
      <div className="mx-auto max-w-xl">
        <Card title={done === "submitted" ? "Thank you" : "Request declined"}>
          <p>{done === "submitted" ? "Your letter has been received. The student can now see that it arrived." : "We've let the student know. Thank you for replying."}</p>
        </Card>
      </div>
    );
  }

  const [row] = await db
    .select({ rec: schema.recommendations, student: schema.students })
    .from(schema.recommendations)
    .innerJoin(schema.students, eq(schema.recommendations.studentId, schema.students.id))
    .where(and(eq(schema.recommendations.submitToken, hashToken(token)), isNull(schema.recommendations.submittedAt), isNull(schema.recommendations.declinedAt)));

  if (!row) {
    return (
      <div className="mx-auto max-w-xl">
        <Card title="This link is no longer valid">
          <p>The letter may already have been submitted, or the request was withdrawn. Ask the student to send a new request if needed.</p>
        </Card>
      </div>
    );
  }
  const name = [row.student.firstName, row.student.lastName].filter(Boolean).join(" ") || "A student";

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <h1 className="text-2xl font-bold">Recommendation letter for {name}</h1>
      <p className="text-slate-600">
        Dear {row.rec.recommenderName}, {name} has asked you for a letter of recommendation for their university applications in Europe.
        You don&apos;t need an account.
      </p>
      <p role="note" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
        Under EU data protection law (GDPR) the student may be able to read your letter.
      </p>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">Not sent: {error}</p>}
      <Card>
        <form action={submitLetter} className="flex flex-col gap-4">
          <input type="hidden" name="token" value={token} />
          <Field label="Upload your letter (PDF, JPG or PNG, up to 4 MB)"><input type="file" name="file" accept=".pdf,.jpg,.jpeg,.png" /></Field>
          <Field label="Or write it here"><textarea name="letterText" rows={12} /></Field>
          <div><Button>Submit letter</Button></div>
        </form>
      </Card>
      <form action={declineLetter}>
        <input type="hidden" name="token" value={token} />
        <Button variant="danger">I can&apos;t write this letter</Button>
      </form>
    </div>
  );
}
