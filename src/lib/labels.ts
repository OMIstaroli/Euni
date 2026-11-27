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
  NL: "Netherlands", IT: "Italy", IE: "Ireland", ES: "Spain", RO: "Romania",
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
