/** The fixed rows every university is described with, in this order. */
export const COMPARISON_ROWS: [string, string][] = [
  ["reference_programme", "Reference programme"],
  ["teaching_language", "Teaching language"],
  ["length", "Length"],
  ["apply_through", "Apply through"],
  ["application_window", "Application window"],
  ["decision_date", "Decision date"],
  ["diploma_accepted", "Diploma accepted"],
  ["romanian_bacalaureat", "Romanian Bacalaureat"],
  ["maths_or_subject_rule", "Maths or subject rule"],
  ["test", "Test"],
  ["how_applicants_are_ranked", "How applicants are ranked"],
  ["english_minimum", "English minimum"],
  ["documents_to_upload", "Documents to upload"],
  ["essay_references_interview", "Essay, references, interview"],
  ["places", "Places"],
  ["application_fee", "Application fee"],
  ["tuition_per_year_eu_non_eu", "Tuition per year, EU / non-EU"],
  ["scholarships", "Scholarships"],
];

export interface ComparisonProfile {
  [key: string]: unknown;
  row_labels?: Record<string, string>;
  substitute_programme?: boolean;
  sources?: { title?: string; url: string }[];
  checked?: string;
}

export const rowValue = (p: ComparisonProfile | null | undefined, key: string) => {
  const v = p?.[key];
  return typeof v === "string" && v.trim() ? v : "Not published";
};
export const isMissing = (v: string) => /^not published$/i.test(v.trim());
