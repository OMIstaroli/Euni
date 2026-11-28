/**
 * Import the researched pilot data (universities.json from the research work).
 *
 *   npm run db:import -- path/to/universities.json            add universities not yet in the database
 *   npm run db:import -- path/to/universities.json --replace  also overwrite ones that exist (deletes their
 *                                                             programmes, intakes and students' list entries!)
 *   add --remove-samples to delete the old sample universities first
 *   add --sync (used by the deploy build): if the file's data_version differs from the one loaded,
 *   delete ALL universities (and students' list entries for them) and import the file. Builds with
 *   the same data_version never touch the database, so edits made in Admin are kept.
 *   add --if-empty to import only when there are no universities yet (used by the deploy build,
 *   so a new site starts with the pilot data and later builds never touch the team's edits)
 *
 * Every fact keeps its source link and checked date. Missing figures (null) are
 * skipped, never guessed. Requirements are imported only where the research
 * stated them clearly, and each intake is marked "requirements partly entered".
 */
import { readFileSync } from "node:fs";
import { eq, inArray } from "drizzle-orm";
import { db, schema } from "./index";
import { EU_EEA } from "@/engine/evaluate";
import type { AppliesTo, Cefr, Rule } from "@/engine/types";
import type { ComparisonProfile } from "@/lib/comparison";

// ---------- input shape (what the research produced) ----------

interface Source { url?: string; checked?: string; note?: string }
interface Fee { category: "eu_eea" | "non_eu" | "all"; amount: number | null; currency?: string; academic_year?: string; period?: string; note?: string; source?: Source }
interface Scholarship { name: string; provider?: string; eligibility?: string; coverage?: string; link?: string; checked?: string; deadline?: string; note?: string }
interface Programme {
  name: string; teaching_languages?: string[]; selection_type?: string; selection_note?: string; places?: number; places_note?: string;
  application_close?: string; tuition?: Fee[]; source?: Source; city?: string; duration_years?: number; ects?: number; note?: string;
  language_requirement?: string;
}
interface University {
  name: string; local_name?: string; country: string; city: string; website?: string; application_portal?: string;
  admission_system?: string; tuition?: Fee[]; scholarships?: Scholarship[]; programmes?: Programme[];
  requirements?: { documents?: string[]; essays?: string | boolean; letters?: number | boolean; language_tests?: string };
  sources?: Source[]; gaps?: string[];
  requirements_profile?: Record<string, string>;
  comparison_profile?: ComparisonProfile;
}

// ---------- helpers ----------

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

export function slugify(x: string) {
  return x.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** "15 January" -> "2027-01-15" for an entry year starting in autumn 2027. Returns null if unclear. */
export function deadlineFor(text: string | undefined, entryYear: number): string | null {
  const m = /^(\d{1,2})\s+([a-z]+)(?:\s+(\d{4}))?$/i.exec(text?.trim() ?? "");
  if (!m) return null;
  const month = MONTHS.indexOf(m[2].toLowerCase());
  if (month === -1) return null;
  // Deadlines from September to December fall in the year before entry.
  const year = m[3] ? Number(m[3]) : month >= 8 ? entryYear - 1 : entryYear;
  return `${year}-${String(month + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

/** Turn the plain-words requirement notes into typed rules, only where they are unambiguous. */
export function rulesFor(u: University, p: Programme): { label: string; rule: Rule; appliesTo?: AppliesTo }[] {
  const out: { label: string; rule: Rule; appliesTo?: AppliesTo }[] = [];
  const r = u.requirements ?? {};
  const nonEu: AppliesTo = { citizenshipNotIn: EU_EEA };

  for (const d of r.documents ?? []) {
    const t = /passport|id\b/i.test(d) ? "passport" : /transcript/i.test(d) ? "transcript" : null;
    if (t) out.push({ label: d.charAt(0).toUpperCase() + d.slice(1), rule: { type: "document", documentType: t } });
  }
  if (typeof r.essays === "string") {
    const words = /(\d+)\s*-\s*(\d+)\s*words/i.exec(r.essays);
    out.push({
      label: r.essays.charAt(0).toUpperCase() + r.essays.slice(1),
      rule: { type: "essay", promptKey: `${slugify(u.name)}-statement`, language: "en", minWords: words ? Number(words[1]) : undefined, maxWords: words ? Number(words[2]) : undefined },
      appliesTo: /non-eu/i.test(r.essays) ? nonEu : undefined,
    });
  }
  if (typeof r.letters === "number" && r.letters > 0) {
    out.push({ label: `${r.letters} recommendation letter${r.letters > 1 ? "s" : ""}`, rule: { type: "recommendation", min: r.letters } });
  }
  const langText = r.language_tests ?? p.language_requirement;
  if (langText) {
    const tests: { test: string; minScore: number }[] = [];
    const ielts = /IELTS\s*([\d.]+)/i.exec(langText);
    const toefl = /TOEFL(?:\s*iBT)?\s*(\d+)/i.exec(langText);
    if (ielts) tests.push({ test: "IELTS", minScore: Number(ielts[1]) });
    if (toefl) tests.push({ test: "TOEFL iBT", minScore: Number(toefl[1]) });
    const cefr = /\b([ABC][12])\b/.exec(langText)?.[1] as Cefr | undefined;
    if (tests.length || cefr) {
      out.push({
        label: `English: ${langText}`,
        rule: { type: "language", language: "en", minCefr: cefr, acceptedTests: tests.length ? tests : undefined, exemptIfInstructionLanguage: true, exemptIfNative: true },
      });
    }
  }
  return out;
}

const firstSource = (u: University): Source | undefined =>
  u.sources?.[0] ?? u.tuition?.find((t) => t.source?.url)?.source ?? u.programmes?.find((p) => p.source?.url)?.source;

const latestChecked = (u: University) =>
  [...(u.sources ?? []).map((s) => s.checked), ...(u.tuition ?? []).map((t) => t.source?.checked), ...(u.scholarships ?? []).map((s) => s.checked)]
    .filter((d): d is string => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort()
    .at(-1) ?? null;

const feeRows = (fees: Fee[] | undefined, owner: { intakeId?: string; universityId?: string }, fallback?: Source) =>
  (fees ?? [])
    .filter((f) => f.amount !== null && f.amount !== undefined)
    .map((f) => ({
      ...owner,
      feeCategory: f.category,
      amount: f.amount as number,
      currency: f.currency ?? "EUR",
      period: f.period ?? "year",
      academicYear: f.academic_year ?? null,
      note: [f.note, f.source?.note].filter(Boolean).join("; ") || null,
      sourceUrl: f.source?.url ?? fallback?.url ?? null,
      verifiedAt: f.source?.checked ?? fallback?.checked ?? null,
    }));

// ---------- import ----------

export async function importPilot(data: { universities: University[] }, opts: { replace: boolean; removeSamples: boolean; entryYear: number }) {
  const report = { added: 0, replaced: 0, skipped: 0, programmes: 0, fees: 0, scholarships: 0, requirements: 0, missingFees: [] as string[] };

  if (opts.removeSamples) {
    const samples = ["uva", "bocconi", "tcd", "uc3m", "unibuc"];
    await db.delete(schema.universities).where(inArray(schema.universities.slug, samples));
  }

  for (const u of data.universities) {
    const slug = slugify(u.name);
    const [existing] = await db.select().from(schema.universities).where(eq(schema.universities.slug, slug));
    if (existing && !opts.replace) { report.skipped++; continue; }
    if (existing) { await db.delete(schema.universities).where(eq(schema.universities.id, existing.id)); report.replaced++; }
    else report.added++;

    const src = firstSource(u);
    const [uni] = await db
      .insert(schema.universities)
      .values({
        slug, name: u.name, localName: u.local_name ?? null, country: u.country.toUpperCase(), city: u.city,
        website: u.website ?? null, applicationPortal: u.application_portal ?? null,
        admissionSummary: u.admission_system ?? null, dataGaps: u.gaps ?? [],
        requirementsProfile: u.requirements_profile ?? null,
        comparisonProfile: u.comparison_profile ?? null,
        sourceUrl: src?.url ?? null, verifiedAt: latestChecked(u),
      })
      .returning();

    const uniFees = feeRows(u.tuition, { universityId: uni.id });
    if (uniFees.length) await db.insert(schema.tuitionFees).values(uniFees);
    report.fees += uniFees.length;
    if ((u.tuition ?? []).some((f) => f.amount === null) || !(u.tuition ?? []).length) report.missingFees.push(u.name);

    for (const s of u.scholarships ?? []) {
      await db.insert(schema.scholarships).values({
        universityId: uni.id, name: s.name, provider: s.provider ?? "university", coverage: s.coverage ?? "",
        conditions: s.eligibility ?? null, link: s.link ?? null, deadlineNote: s.deadline ?? null,
        sourceUrl: s.link ?? null, verifiedAt: s.checked ?? null,
      });
      report.scholarships++;
    }

    for (const p of u.programmes ?? []) {
      const notes = [p.selection_note, p.places_note, p.note].filter(Boolean).join("; ") || null;
      const [prog] = await db
        .insert(schema.programmes)
        .values({
          universityId: uni.id, name: p.name, teachingLanguages: p.teaching_languages ?? ["en"],
          selectionType: p.selection_type ?? null, places: p.places ?? null, city: p.city ?? null,
          durationYears: p.duration_years ?? null, ects: p.ects ?? null, notes,
          sourceUrl: p.source?.url ?? null, verifiedAt: p.source?.checked ?? null,
        })
        .returning();
      const [intake] = await db
        .insert(schema.intakes)
        .values({
          programmeId: prog.id, label: `Entry ${opts.entryYear}-${String(opts.entryYear + 1).slice(2)}`,
          applicationCloses: deadlineFor(p.application_close, opts.entryYear),
          sourceUrl: p.source?.url ?? null, verifiedAt: p.source?.checked ?? null,
        })
        .returning();
      const progFees = feeRows(p.tuition, { intakeId: intake.id }, p.source);
      if (progFees.length) await db.insert(schema.tuitionFees).values(progFees);
      report.fees += progFees.length;

      for (const [i, r] of rulesFor(u, p).entries()) {
        await db.insert(schema.requirements).values({
          intakeId: intake.id, kind: "rule", label: r.label, rule: r.rule, appliesTo: r.appliesTo ?? null,
          mandatory: true, sortOrder: i, sourceUrl: src?.url ?? null, verifiedAt: latestChecked(u),
        });
        report.requirements++;
      }
      report.programmes++;
    }
  }
  return report;
}

async function main() {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith("--"));
  if (!file) {
    console.error("Usage: npm run db:import -- path/to/universities.json [--replace] [--remove-samples]");
    process.exit(1);
  }
  if (args.includes("--sync")) {
    const data = JSON.parse(readFileSync(file, "utf8"));
    const version = String(data.data_version ?? "");
    if (!version) throw new Error("--sync needs a data_version in the file");
    const [row] = await db.select().from(schema.appMeta).where(eq(schema.appMeta.key, "data_version"));
    if (row?.value === version) { console.log(`University data ${version} already loaded; nothing to do.`); process.exit(0); }
    await db.delete(schema.universities);
    const report = await importPilot(data, { replace: true, removeSamples: false, entryYear: 2027 });
    await db.insert(schema.appMeta).values({ key: "data_version", value: version })
      .onConflictDoUpdate({ target: schema.appMeta.key, set: { value: version, updatedAt: new Date() } });
    console.log(`Loaded university data ${version}:`, JSON.stringify(report));
    process.exit(0);
  }
  if (args.includes("--if-empty")) {
    const [any] = await db.select({ id: schema.universities.id }).from(schema.universities).limit(1);
    if (any) { console.log("Universities already exist; pilot import skipped."); process.exit(0); }
  }
  const data = JSON.parse(readFileSync(file, "utf8"));
  const report = await importPilot(data, { replace: args.includes("--replace"), removeSamples: args.includes("--remove-samples"), entryYear: 2027 });
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

if (process.argv[1]?.endsWith("import-pilot.ts")) main().catch((e) => { console.error(e); process.exit(1); });
