"use client";

import { useState } from "react";
import type { Rule, RuleType } from "@/engine/types";
import { QUALIFICATION_LABELS } from "@/lib/labels";

// Kept in sync with lib/rule-form.ts (duplicated so this client file stays tiny).
const TYPES: [RuleType, string][] = [
  ["qualification", "Accepted school qualification"],
  ["min_overall", "Minimum overall result"],
  ["subject_result", "Subject grade"],
  ["language", "Language level"],
  ["admission_test", "Admission test score"],
  ["essay", "Essay or motivation letter"],
  ["recommendation", "Recommendation letters"],
  ["document", "Document upload"],
  ["activities", "Activities"],
  ["eligibility", "Age or citizenship"],
  ["application_question", "University-specific question"],
  ["fee", "Application fee"],
  ["external_step", "Step outside Euni (interview, exam on site)"],
];
const QUALS = Object.entries(QUALIFICATION_LABELS);
const CEFR = ["A1", "A2", "B1", "B2", "C1", "C2"];
const DOCS = ["transcript", "diploma", "passport", "cv", "portfolio", "certificate", "translation"];

function F({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span>{label}</span>
      {children}
      {hint && <span className="text-xs font-normal text-slate-600">{hint}</span>}
    </label>
  );
}
function Check({ name, label, on }: { name: string; label: string; on?: boolean }) {
  return (
    <label className="flex items-center gap-2 font-normal">
      <input type="checkbox" name={name} defaultChecked={on} className="w-auto" /> {label}
    </label>
  );
}
const tests = (t?: { test: string; minScore: number }[]) => (t ?? []).map((x) => `${x.test} ${x.minScore}`).join("; ");

/** Shows only the fields that the chosen rule type needs. */
export function RuleFields({ initial }: { initial?: Rule }) {
  const [type, setType] = useState<RuleType>(initial?.type ?? "qualification");
  const r = (initial?.type === type ? initial : undefined) as Record<string, unknown> | undefined;
  const v = (k: string) => (r?.[k] as string | number | undefined) ?? "";

  return (
    <div className="flex flex-col gap-3">
      <F label="What kind of requirement?">
        <select name="ruleType" value={type} onChange={(e) => setType(e.target.value as RuleType)}>
          {TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </F>
      <div className="grid gap-3 md:grid-cols-2">
        {type === "qualification" && (
          <div className="md:col-span-2">
            <fieldset>
            <legend className="text-sm font-medium text-slate-700">Accepted qualifications</legend>
            <div className="mt-1 grid grid-cols-2 gap-1">
              {QUALS.map(([k, l]) => (
                <Check key={k} name={`q_${k}`} label={l} on={(r?.acceptedTypes as string[] | undefined)?.includes(k)} />
              ))}
            </div>
            </fieldset>
          </div>
        )}
        {type === "min_overall" && (
          <>
            <F label="For which qualification?" hint="Leave empty to use the normalised percentage">
              <select name="qualificationType" defaultValue={v("qualificationType")}>
                <option value="">Normalised % (any qualification)</option>
                {QUALS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </F>
            <F label="Minimum result as issued" hint='e.g. 32 for IB, AAB for A levels, 85 for Maturità'><input name="min" defaultValue={v("min")} /></F>
            <F label="Or minimum normalised %"><input name="minNormalised" type="number" defaultValue={v("minNormalised")} /></F>
          </>
        )}
        {type === "subject_result" && (
          <>
            <F label="Subject" hint="e.g. mathematics, english, physics"><input name="subject" defaultValue={v("subject")} /></F>
            <F label="Minimum grade" hint="e.g. 6, B, H4"><input name="minGrade" defaultValue={v("minGrade")} /></F>
            <F label="Level (optional)" hint="e.g. HL"><input name="level" defaultValue={v("level")} /></F>
            <F label="Only for qualification (optional)">
              <select name="qualificationType" defaultValue={v("qualificationType")}>
                <option value="">Any</option>
                {QUALS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </F>
          </>
        )}
        {type === "language" && (
          <>
            <F label="Language code" hint="en, it, es, nl, ro"><input name="language" defaultValue={v("language") || "en"} /></F>
            <F label="Minimum CEFR level">
              <select name="minCefr" defaultValue={v("minCefr")}><option value="">None</option>{CEFR.map((c) => <option key={c}>{c}</option>)}</select>
            </F>
            <F label="Accepted tests and minimum scores" hint='Separate with ";" e.g. IELTS 6.5; TOEFL iBT 90'>
              <input name="tests" defaultValue={tests(r?.acceptedTests as never)} />
            </F>
            <div className="flex flex-col gap-1 pt-6">
              <Check name="exemptIfInstructionLanguage" label="Exempt if schooled in this language" on={r ? !!r.exemptIfInstructionLanguage : true} />
              <Check name="exemptIfNative" label="Exempt if native speaker" on={r ? !!r.exemptIfNative : true} />
            </div>
          </>
        )}
        {type === "admission_test" && (
          <F label="Accepted tests and minimum scores" hint='Any one is enough. e.g. SAT 1350; TOLC-E 18'>
            <input name="tests" defaultValue={tests(r?.tests as never)} />
          </F>
        )}
        {type === "essay" && (
          <>
            <F label="Prompt key" hint="Short id students link their essay to, e.g. bocconi-motivation"><input name="promptKey" defaultValue={v("promptKey")} /></F>
            <F label="Language (optional)"><input name="language" defaultValue={v("language")} /></F>
            <F label="Maximum words"><input name="maxWords" type="number" defaultValue={v("maxWords")} /></F>
            <F label="Minimum words"><input name="minWords" type="number" defaultValue={v("minWords")} /></F>
          </>
        )}
        {type === "recommendation" && (
          <>
            <F label="How many letters"><input name="min" type="number" defaultValue={v("min") || 1} /></F>
            <F label="Of which from a teacher"><input name="minFromTeacher" type="number" defaultValue={v("minFromTeacher")} /></F>
          </>
        )}
        {type === "document" && (
          <>
            <F label="Document type">
              <select name="documentType" defaultValue={v("documentType")}>{DOCS.map((d) => <option key={d}>{d}</option>)}</select>
            </F>
            <div className="flex flex-col gap-1 pt-6">
              <Check name="certifiedCopy" label="Must be a certified copy" on={!!r?.certifiedCopy} />
              <Check name="officialTranslation" label="Must have an official translation" on={!!r?.officialTranslation} />
            </div>
          </>
        )}
        {type === "activities" && <F label="Minimum number of activities"><input name="minCount" type="number" defaultValue={v("minCount") || 1} /></F>}
        {type === "eligibility" && (
          <>
            <F label="Minimum age (optional)"><input name="minAge" type="number" defaultValue={v("minAge")} /></F>
            <F label="Only citizens of (optional)" hint="Country codes, comma separated"><input name="citizenshipIn" defaultValue={((r?.citizenshipIn as string[]) ?? []).join(", ")} /></F>
          </>
        )}
        {type === "fee" && (
          <>
            <F label="Amount"><input name="amount" type="number" defaultValue={v("amount")} /></F>
            <F label="Currency"><input name="currency" defaultValue={v("currency") || "EUR"} /></F>
          </>
        )}
        {type === "external_step" && <F label="Description"><input name="description" defaultValue={v("description")} placeholder="Online interview" /></F>}
        {type === "application_question" && <p className="text-sm text-slate-500 md:col-span-2">Put the question in the label above. Students mark it done once they have answered it on the portal.</p>}
      </div>
    </div>
  );
}
