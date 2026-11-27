/**
 * Turns the admin's plain form fields into a typed Rule, and a Rule back into
 * a plain-English sentence. Lets the team edit requirements without JSON.
 */
import { CEFR_LEVELS, QUALIFICATION_TYPES, type Cefr, type QualificationType, type Rule, type RuleType } from "@/engine/types";
import { QUALIFICATION_LABELS } from "./labels";

export const RULE_TYPE_LABELS: Record<RuleType, string> = {
  qualification: "Accepted school qualification",
  min_overall: "Minimum overall result",
  subject_result: "Subject grade",
  language: "Language level",
  admission_test: "Admission test score",
  essay: "Essay or motivation letter",
  recommendation: "Recommendation letters",
  document: "Document upload",
  activities: "Activities",
  eligibility: "Age or citizenship",
  application_question: "University-specific question",
  fee: "Application fee",
  external_step: "Step outside Euni (interview, exam on site)",
};

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => {
  const v = str(fd, k);
  if (!v) return undefined;
  const n = Number(v.replace(",", "."));
  if (Number.isNaN(n)) throw new Error(`"${k}" must be a number`);
  return n;
};
const bool = (fd: FormData, k: string) => fd.get(k) === "on";
const codes = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

/** "IELTS 6.5; TOEFL iBT 90" -> [{test:"IELTS",minScore:6.5},{test:"TOEFL iBT",minScore:90}] */
export function parseTests(s: string): { test: string; minScore: number }[] {
  return s
    .split(/[;\n]/)
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const m = /^(.*\S)\s+([\d.,]+)$/.exec(x);
      if (!m) throw new Error(`Write each test as "name score", e.g. "IELTS 6.5". Problem: "${x}"`);
      return { test: m[1], minScore: Number(m[2].replace(",", ".")) };
    });
}
export const formatTests = (t?: { test: string; minScore: number }[]) => (t ?? []).map((x) => `${x.test} ${x.minScore}`).join("; ");

export function ruleFromForm(type: RuleType, fd: FormData): Rule {
  switch (type) {
    case "qualification": {
      const accepted = QUALIFICATION_TYPES.filter((q) => bool(fd, `q_${q}`));
      if (!accepted.length) throw new Error("Tick at least one accepted qualification");
      return { type, acceptedTypes: accepted };
    }
    case "min_overall": {
      const q = str(fd, "qualificationType");
      if (!q) {
        const minNormalised = num(fd, "minNormalised");
        if (minNormalised === undefined) throw new Error("Enter a minimum percentage");
        return { type, minNormalised };
      }
      const min = str(fd, "min");
      if (!min) throw new Error("Enter the minimum result");
      return { type, qualificationType: q as QualificationType, min };
    }
    case "subject_result": {
      const subject = str(fd, "subject").toLowerCase();
      const minGrade = str(fd, "minGrade");
      if (!subject || !minGrade) throw new Error("Enter the subject and minimum grade");
      return {
        type, subject, minGrade,
        level: str(fd, "level") || undefined,
        qualificationType: (str(fd, "qualificationType") || undefined) as QualificationType | undefined,
      };
    }
    case "language": {
      const language = str(fd, "language").toLowerCase();
      if (!language) throw new Error("Enter the language code, e.g. en");
      const tests = str(fd, "tests");
      return {
        type, language,
        minCefr: (str(fd, "minCefr") || undefined) as Cefr | undefined,
        acceptedTests: tests ? parseTests(tests) : undefined,
        exemptIfInstructionLanguage: bool(fd, "exemptIfInstructionLanguage"),
        exemptIfNative: bool(fd, "exemptIfNative"),
      };
    }
    case "admission_test": {
      const tests = parseTests(str(fd, "tests"));
      if (!tests.length) throw new Error("Enter at least one test");
      return { type, tests };
    }
    case "essay": {
      const promptKey = str(fd, "promptKey");
      if (!promptKey) throw new Error("Enter a prompt key, e.g. bocconi-motivation");
      return { type, promptKey, language: str(fd, "language") || undefined, maxWords: num(fd, "maxWords"), minWords: num(fd, "minWords") };
    }
    case "recommendation":
      return { type, min: num(fd, "min") ?? 1, minFromTeacher: num(fd, "minFromTeacher") };
    case "document": {
      const documentType = str(fd, "documentType");
      return { type, documentType, certifiedCopy: bool(fd, "certifiedCopy"), officialTranslation: bool(fd, "officialTranslation") };
    }
    case "activities":
      return { type, minCount: num(fd, "minCount") ?? 1 };
    case "eligibility": {
      const c = codes(str(fd, "citizenshipIn")).map((x) => x.toUpperCase());
      return { type, minAge: num(fd, "minAge"), citizenshipIn: c.length ? c : undefined };
    }
    case "application_question":
      return { type };
    case "fee":
      return { type, amount: num(fd, "amount") ?? 0, currency: str(fd, "currency") || "EUR" };
    case "external_step":
      return { type, description: str(fd, "description") || undefined };
  }
}

const q = (t?: QualificationType) => (t ? QUALIFICATION_LABELS[t] : "");

/** Plain-English summary of a rule for the admin list. */
export function describeRule(r: Rule): string {
  switch (r.type) {
    case "qualification": return `One of: ${r.acceptedTypes.map(q).join(", ")}`;
    case "min_overall": return r.qualificationType ? `${q(r.qualificationType)}: at least ${r.min}` : `Normalised score at least ${r.minNormalised}%`;
    case "subject_result": return `${r.subject}${r.level ? ` ${r.level}` : ""} grade ${r.minGrade} or better${r.qualificationType ? ` (${q(r.qualificationType)})` : ""}`;
    case "language": return [
      `${r.language.toUpperCase()}${r.minCefr ? ` at ${r.minCefr}` : ""}`,
      r.acceptedTests?.length ? `tests: ${formatTests(r.acceptedTests)}` : "",
      r.exemptIfInstructionLanguage ? "exempt if schooled in it" : "",
      r.exemptIfNative ? "exempt if native" : "",
    ].filter(Boolean).join(" · ");
    case "admission_test": return formatTests(r.tests).replaceAll(";", " or");
    case "essay": return `Prompt "${r.promptKey}"${r.language ? `, in ${r.language}` : ""}${r.maxWords ? `, max ${r.maxWords} words` : ""}${r.minWords ? `, min ${r.minWords} words` : ""}`;
    case "recommendation": return `At least ${r.min}${r.minFromTeacher ? `, ${r.minFromTeacher} from a teacher` : ""}`;
    case "document": return `${r.documentType}${r.certifiedCopy ? ", certified copy" : ""}${r.officialTranslation ? ", official translation" : ""}`;
    case "activities": return `At least ${r.minCount} activities`;
    case "eligibility": return [r.minAge !== undefined ? `age ${r.minAge}+` : "", r.citizenshipIn ? `citizens of ${r.citizenshipIn.join(", ")}` : ""].filter(Boolean).join(" · ") || "Anyone";
    case "application_question": return "Student confirms they answered it";
    case "fee": return `${r.amount} ${r.currency}`;
    case "external_step": return r.description ?? "Student confirms when done";
  }
}

export { CEFR_LEVELS, QUALIFICATION_TYPES };
