import { Card } from "@/components/ui";

export const metadata = { title: "Privacy · Euni" };

// DRAFT: to be reviewed by someone qualified in GDPR before the pilot.
export default function Privacy() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-2xl font-bold">Privacy notice</h1>
      <Card>
        <div className="flex flex-col gap-3 text-sm leading-6">
          <p className="rounded bg-amber-50 p-2 text-amber-800">Draft for the pilot. It will be reviewed before launch.</p>
          <p><b>What we keep.</b> The profile you fill in (personal details, education, activities, essays, letters and documents) and the universities on your list.</p>
          <p><b>Why.</b> To show which university requirements you have met. Euni does not send your data to universities in this phase; you apply on each university&apos;s own portal.</p>
          <p><b>Where.</b> On servers in the European Union.</p>
          <p><b>Optional data.</b> Support needs and family income are optional and never shared by default.</p>
          <p><b>Your rights.</b> You can download all your data or delete your account at any time from the Account page. Deleting removes everything, including uploaded files.</p>
          <p><b>Recommendation letters.</b> You may be able to read letters written about you; recommenders are told this.</p>
          <p><b>Age.</b> Euni is for students aged 16 and over.</p>
        </div>
      </Card>
    </div>
  );
}
