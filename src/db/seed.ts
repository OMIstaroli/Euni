/**
 * Seed the pilot catalogue with SAMPLE data.
 *
 * Every number and requirement below is an illustrative placeholder written to
 * exercise the engine. None of it is verified: verifiedAt and sourceUrl are left
 * empty so the UI shows "not yet verified". Replace with the researched pilot
 * data (19 universities, NL / IT / IE / ES / RO) before showing it to students.
 *
 * Run: npm run db:seed
 */
import { db, schema } from "./index";
import type { AppliesTo, Rule } from "@/engine/types";
import { EU_EEA } from "@/engine/evaluate";

type Req =
  | { kind: "rule"; label: string; rule: Rule; mandatory?: boolean; appliesTo?: AppliesTo }
  | { kind: "group"; label: string; op: "ALL" | "ANY" | "AT_LEAST"; n?: number; children: Req[] };

interface SampleProgramme {
  uni: { slug: string; name: string; localName?: string; country: string; city: string; website: string; portal: string };
  programme: { name: string; languages: string[]; years: number; ects: number; selection: string; places?: number };
  intake: { start: string; opens: string; closes: string; fee?: number };
  tuition: { category: "national" | "eu_eea" | "non_eu"; amount: number }[];
  scholarships: { name: string; provider: string; coverage: string; conditions: string }[];
  requirements: Req[];
}

const englishB2: Rule = {
  type: "language", language: "en", minCefr: "B2",
  acceptedTests: [{ test: "IELTS", minScore: 6.5 }, { test: "TOEFL iBT", minScore: 90 }],
  exemptIfInstructionLanguage: true, exemptIfNative: true,
};
const nonEu: AppliesTo = { citizenshipNotIn: EU_EEA };

const SAMPLES: SampleProgramme[] = [
  {
    uni: { slug: "uva", name: "University of Amsterdam", localName: "Universiteit van Amsterdam", country: "NL", city: "Amsterdam", website: "https://www.uva.nl", portal: "Studielink" },
    programme: { name: "BSc Economics and Business Economics", languages: ["en"], years: 3, ects: 180, selection: "numerus_fixus" },
    intake: { start: "2027-09-01", opens: "2026-10-01", closes: "2027-01-15" },
    tuition: [{ category: "eu_eea", amount: 2600 }, { category: "non_eu", amount: 13000 }],
    scholarships: [{ name: "Amsterdam Merit Scholarship (sample)", provider: "university", coverage: "tuition_waiver", conditions: "Non-EU, excellent grades" }],
    requirements: [
      { kind: "rule", label: "Accepted school qualification", rule: { type: "qualification", acceptedTypes: ["nl_vwo", "ib_diploma", "a_levels", "it_maturita", "ro_bacalaureat", "es_bachillerato", "irish_leaving_cert"] } },
      { kind: "rule", label: "Mathematics (IB Maths HL 5 or equivalent)", rule: { type: "subject_result", subject: "mathematics", minGrade: "5", level: "HL", qualificationType: "ib_diploma" }, appliesTo: { qualificationType: ["ib_diploma"] } },
      { kind: "rule", label: "English at B2", rule: englishB2 },
      { kind: "rule", label: "Matching selection test", rule: { type: "external_step", description: "Online selection test" } },
      { kind: "rule", label: "Passport copy", rule: { type: "document", documentType: "passport" }, appliesTo: nonEu },
    ],
  },
  {
    uni: { slug: "bocconi", name: "Bocconi University", localName: "Università Commerciale Luigi Bocconi", country: "IT", city: "Milan", website: "https://www.unibocconi.it", portal: "Bocconi online application" },
    programme: { name: "BSc International Economics and Management", languages: ["en"], years: 3, ects: 180, selection: "selective" },
    intake: { start: "2027-09-01", opens: "2026-09-15", closes: "2027-03-01", fee: 100 },
    tuition: [{ category: "eu_eea", amount: 15000 }, { category: "non_eu", amount: 15000 }],
    scholarships: [{ name: "Bocconi Merit Award (sample)", provider: "university", coverage: "both", conditions: "Top applicants by admission score" }],
    requirements: [
      { kind: "group", label: "Academic results: one of", op: "ANY", children: [
        { kind: "rule", label: "IB 34 points", rule: { type: "min_overall", qualificationType: "ib_diploma", min: "34" } },
        { kind: "rule", label: "A levels AAA", rule: { type: "min_overall", qualificationType: "a_levels", min: "AAA" } },
        { kind: "rule", label: "Maturità 85/100", rule: { type: "min_overall", qualificationType: "it_maturita", min: "85" } },
        { kind: "rule", label: "Normalised score 80%", rule: { type: "min_overall", minNormalised: 80 } },
      ] },
      { kind: "rule", label: "SAT 1350 or Bocconi test", rule: { type: "admission_test", tests: [{ test: "SAT", minScore: 1350 }, { test: "Bocconi Online Test", minScore: 60 }] } },
      { kind: "rule", label: "English at B2", rule: englishB2 },
      { kind: "rule", label: "Application fee (100 EUR)", rule: { type: "fee", amount: 100, currency: "EUR" } },
    ],
  },
  {
    uni: { slug: "tcd", name: "Trinity College Dublin", country: "IE", city: "Dublin", website: "https://www.tcd.ie", portal: "CAO" },
    programme: { name: "BA Computer Science", languages: ["en"], years: 4, ects: 240, selection: "selective" },
    intake: { start: "2027-09-13", opens: "2026-11-05", closes: "2027-02-01", fee: 45 },
    tuition: [{ category: "eu_eea", amount: 3000 }, { category: "non_eu", amount: 26000 }],
    scholarships: [{ name: "Global Excellence Scholarship (sample)", provider: "university", coverage: "tuition_waiver", conditions: "Non-EU, high academic results" }],
    requirements: [
      { kind: "rule", label: "Accepted school qualification", rule: { type: "qualification", acceptedTypes: ["irish_leaving_cert", "ib_diploma", "a_levels", "it_maturita", "nl_vwo", "ro_bacalaureat", "es_bachillerato"] } },
      { kind: "group", label: "Mathematics: one of", op: "ANY", children: [
        { kind: "rule", label: "Leaving Cert Maths H4", rule: { type: "subject_result", subject: "mathematics", minGrade: "H4", qualificationType: "irish_leaving_cert" } },
        { kind: "rule", label: "IB Maths HL 5", rule: { type: "subject_result", subject: "mathematics", minGrade: "5", level: "HL", qualificationType: "ib_diploma" } },
        { kind: "rule", label: "A level Maths B", rule: { type: "subject_result", subject: "mathematics", minGrade: "B", qualificationType: "a_levels" } },
      ] },
      { kind: "rule", label: "English at B2", rule: englishB2 },
    ],
  },
  {
    uni: { slug: "uc3m", name: "Carlos III University of Madrid", localName: "Universidad Carlos III de Madrid", country: "ES", city: "Getafe", website: "https://www.uc3m.es", portal: "UC3M application portal" },
    programme: { name: "Bachelor in Data Science and Engineering", languages: ["en"], years: 4, ects: 240, selection: "numerus_fixus", places: 120 },
    intake: { start: "2027-09-06", opens: "2027-03-01", closes: "2027-06-30" },
    tuition: [{ category: "eu_eea", amount: 1800 }, { category: "non_eu", amount: 6000 }],
    scholarships: [{ name: "UC3M Excellence Grant (sample)", provider: "university", coverage: "tuition_waiver", conditions: "Admission grade above threshold" }],
    requirements: [
      { kind: "rule", label: "Accepted school qualification", rule: { type: "qualification", acceptedTypes: ["es_bachillerato", "ib_diploma", "a_levels", "it_maturita", "nl_vwo", "ro_bacalaureat", "irish_leaving_cert"] } },
      { kind: "rule", label: "Overall result at least 70%", rule: { type: "min_overall", minNormalised: 70 } },
      { kind: "rule", label: "English at B2", rule: englishB2 },
      { kind: "rule", label: "Certified translation of diploma", rule: { type: "document", documentType: "diploma", officialTranslation: true }, appliesTo: { qualificationType: ["ro_bacalaureat", "it_maturita", "nl_vwo"] } },
    ],
  },
  {
    uni: { slug: "unibuc", name: "University of Bucharest", localName: "Universitatea din București", country: "RO", city: "Bucharest", website: "https://unibuc.ro", portal: "University admission platform" },
    programme: { name: "BA Political Science (English)", languages: ["en"], years: 3, ects: 180, selection: "selective" },
    intake: { start: "2027-10-01", opens: "2027-07-10", closes: "2027-07-20" },
    tuition: [{ category: "national", amount: 0 }, { category: "eu_eea", amount: 0 }, { category: "non_eu", amount: 2430 }],
    scholarships: [{ name: "Merit scholarship (sample)", provider: "government", coverage: "stipend", conditions: "Grades in the first year" }],
    requirements: [
      { kind: "rule", label: "Bacalaureat or equivalent", rule: { type: "qualification", acceptedTypes: ["ro_bacalaureat", "ib_diploma", "a_levels", "it_maturita", "nl_vwo", "es_bachillerato", "irish_leaving_cert"] } },
      { kind: "rule", label: "English at B2", rule: englishB2 },
      { kind: "rule", label: "Motivation letter (max 500 words)", rule: { type: "essay", promptKey: "unibuc-motivation", language: "en", maxWords: 500 } },
      { kind: "rule", label: "Interview", rule: { type: "external_step", description: "Online interview" } },
      { kind: "rule", label: "Recommendation letter", rule: { type: "recommendation", min: 1 }, mandatory: false },
    ],
  },
];

async function insertReqs(intakeId: string, reqs: Req[], parentId: string | null) {
  for (const [i, r] of reqs.entries()) {
    const [row] = await db
      .insert(schema.requirements)
      .values({
        intakeId,
        parentId,
        kind: r.kind,
        label: r.label,
        sortOrder: i,
        ...(r.kind === "group"
          ? { op: r.op, n: r.n }
          : { rule: r.rule, mandatory: r.mandatory ?? true, appliesTo: r.appliesTo }),
      })
      .returning();
    if (r.kind === "group") await insertReqs(intakeId, r.children, row.id);
  }
}

async function main() {
  // Start clean (catalogue only; student data is kept).
  await db.delete(schema.scholarships);
  await db.delete(schema.universities);

  for (const s of SAMPLES) {
    const [uni] = await db
      .insert(schema.universities)
      .values({ slug: s.uni.slug, name: s.uni.name, localName: s.uni.localName, country: s.uni.country, city: s.uni.city, website: s.uni.website, applicationPortal: s.uni.portal })
      .returning();
    const [prog] = await db
      .insert(schema.programmes)
      .values({ universityId: uni.id, name: s.programme.name, teachingLanguages: s.programme.languages, durationYears: s.programme.years, ects: s.programme.ects, selectionType: s.programme.selection, places: s.programme.places })
      .returning();
    const [intake] = await db
      .insert(schema.intakes)
      .values({ programmeId: prog.id, startDate: s.intake.start, applicationOpens: s.intake.opens, applicationCloses: s.intake.closes, applicationFee: s.intake.fee })
      .returning();
    await db.insert(schema.tuitionFees).values(s.tuition.map((t) => ({ intakeId: intake.id, feeCategory: t.category, amount: t.amount })));
    await db.insert(schema.scholarships).values(s.scholarships.map((x) => ({ universityId: uni.id, ...x })));
    await insertReqs(intake.id, s.requirements, null);
  }
  console.log(`Seeded ${SAMPLES.length} sample programmes.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
