import Link from "next/link";
import { Card } from "@/components/ui";
import { MIN_AGE } from "@/lib/session";

export default function TooYoung() {
  return (
    <div className="mx-auto max-w-lg">
      <Card title={`Euni is for students aged ${MIN_AGE} and over`}>
        <p className="mb-3">We haven&apos;t kept any of your details. You&apos;re welcome back once you turn {MIN_AGE}.</p>
        <Link href="/login" className="text-brand underline">Back to the start</Link>
      </Card>
    </div>
  );
}
