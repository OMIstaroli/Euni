import type { QualificationType } from "@/engine";

export const QUALIFICATION_LABELS: Record<QualificationType, string> = {
  ib_diploma: "IB Diploma",
  a_levels: "A levels",
  irish_leaving_cert: "Irish Leaving Certificate",
  nl_vwo: "Dutch VWO diploma",
  it_maturita: "Italian Diploma di Maturità",
  es_bachillerato: "Spanish Bachillerato",
  ro_bacalaureat: "Romanian Bacalaureat",
  other_national: "Other national diploma",
};

export const COUNTRY_NAMES: Record<string, string> = {
  AT: "Austria", BE: "Belgium", CH: "Switzerland", DE: "Germany", DK: "Denmark", ES: "Spain", FI: "Finland",
  FR: "France", GB: "United Kingdom", IE: "Ireland", IT: "Italy", NL: "Netherlands", NO: "Norway",
  PL: "Poland", PT: "Portugal", RO: "Romania", SE: "Sweden",
};

export const SELECTION_LABELS: Record<string, string> = {
  open: "Open admission",
  numerus_fixus: "Limited places (numerus fixus)",
  selective: "Selective",
  entrance_exam: "Entrance exam",
};

/** Which tuition category applies to this student for a university in `country`. */
export function feeCategoryFor(citizenships: string[], country: string, euEea: string[]): "national" | "eu_eea" | "non_eu" {
  if (citizenships.includes(country)) return "national";
  if (citizenships.some((c) => euEea.includes(c))) return "eu_eea";
  return "non_eu";
}

type Fee = { intakeId: string | null; universityId: string | null; feeCategory: string; amount: number; currency: string; period: string; note: string | null; academicYear: string | null };

/**
 * The fee a student pays: the intake's own fee if entered, else the university-wide fee.
 * Home-country students pay the EU rate unless a national rate exists; "all" applies to everyone.
 */
export function feeFor<T extends Fee>(fees: T[], category: "national" | "eu_eea" | "non_eu", intakeId: string | null, universityId: string): T | undefined {
  const chain = { national: ["national", "eu_eea", "all"], eu_eea: ["eu_eea", "all"], non_eu: ["non_eu", "all"] }[category];
  const pick = (list: T[]) => chain.map((c) => list.find((f) => f.feeCategory === c)).find(Boolean);
  return (intakeId ? pick(fees.filter((f) => f.intakeId === intakeId)) : undefined) ?? pick(fees.filter((f) => f.universityId === universityId && !f.intakeId));
}

export function shortDate(d: string | null | undefined) {
  if (!d) return null;
  return new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
