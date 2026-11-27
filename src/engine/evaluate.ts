import { ageOn, cefrAtLeast, gradeAtLeast, overallAtLeast } from "./grades";
import type {
  AppliesTo,
  Bucket,
  EvaluationSummary,
  GroupNode,
  NodeResult,
  ProfileSection,
  ProfileSnapshot,
  RequirementNode,
  Rule,
  RuleNode,
  Status,
} from "./types";

/** EU + EEA + Switzerland, for fee status and "applies to" conditions. */
export const EU_EEA = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT",
  "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO", "CH",
];

type Check = { status: Status; reason: string; fixIn?: ProfileSection };

export function bucketOf(status: Status): Bucket {
  if (status === "met" || status === "conditionally_met") return "met";
  if (status === "not_applicable") return "hidden";
  return "outstanding";
}

/** Best first. Used to roll statuses up through groups. */
const RANK: Record<Exclude<Status, "not_applicable">, number> = {
  met: 0,
  conditionally_met: 1,
  needs_review: 2,
  missing: 3,
  not_met: 4,
};

// ---------- Step 1: applies-to ----------

function applies(cond: AppliesTo | undefined, p: ProfileSnapshot): boolean {
  if (!cond) return true;
  if (cond.citizenshipIn && !p.citizenships.some((c) => cond.citizenshipIn!.includes(c))) return false;
  // "Not in" means: applies only if the student has NO citizenship from the list.
  if (cond.citizenshipNotIn && p.citizenships.some((c) => cond.citizenshipNotIn!.includes(c))) return false;
  if (cond.qualificationType && !p.qualifications.some((q) => cond.qualificationType!.includes(q.type)))
    return false;
  return true;
}

// ---------- Steps 2-5: per-type checks ----------

function confirmed(node: RuleNode, p: ProfileSnapshot, what: string, fixIn: ProfileSection): Check {
  return p.confirmations.includes(node.id)
    ? { status: "met", reason: `${what} confirmed by you` }
    : { status: "needs_review", reason: `Euni can't check this. Mark it done when ${what.toLowerCase()} is complete.`, fixIn };
}

function checkRule(node: RuleNode, p: ProfileSnapshot): Check {
  const r: Rule = node.rule;
  switch (r.type) {
    case "qualification": {
      const q = p.qualifications.find((q) => r.acceptedTypes.includes(q.type));
      if (!q) {
        return p.qualifications.length === 0
          ? { status: "missing", reason: "Add your school qualification", fixIn: "education" }
          : { status: "not_met", reason: "Your qualification is not on this programme's accepted list", fixIn: "education" };
      }
      return q.status === "completed"
        ? { status: "met", reason: "Accepted qualification" }
        : { status: "conditionally_met", reason: "Accepted qualification, depends on final results" };
    }

    case "min_overall": {
      if (r.qualificationType) {
        const q = p.qualifications.find((q) => q.type === r.qualificationType);
        if (!q) return { status: "not_applicable", reason: "You don't hold this qualification" };
        if (!q.overallResult) return { status: "missing", reason: "Add your overall result", fixIn: "education" };
        const ok = overallAtLeast(q.type, q.overallResult, r.min ?? "");
        if (ok === null) return { status: "needs_review", reason: "Euni can't compare these grading scales", fixIn: "education" };
        if (!ok) return { status: "not_met", reason: `You have ${q.overallResult}; the minimum is ${r.min}`, fixIn: "education" };
        return q.status === "completed"
          ? { status: "met", reason: `${q.overallResult} meets the minimum of ${r.min}` }
          : { status: "conditionally_met", reason: `Predicted ${q.overallResult}, depends on final results` };
      }
      const q = p.qualifications.find((q) => q.normalisedScore !== undefined);
      if (!q || q.normalisedScore === undefined)
        return { status: "missing", reason: "Add your overall result", fixIn: "education" };
      if (q.normalisedScore < (r.minNormalised ?? 0))
        return { status: "not_met", reason: `Normalised score ${q.normalisedScore}%; the minimum is ${r.minNormalised}%`, fixIn: "education" };
      return q.status === "completed"
        ? { status: "met", reason: "Meets the minimum score" }
        : { status: "conditionally_met", reason: "Predicted score meets the minimum" };
    }

    case "subject_result": {
      const quals = p.qualifications.filter((q) => !r.qualificationType || q.type === r.qualificationType);
      if (r.qualificationType && quals.length === 0)
        return { status: "not_applicable", reason: "You don't hold this qualification" };
      const results = quals.flatMap((q) => q.subjects.map((s) => ({ ...s, qual: q })));
      const same = results.filter((s) => s.subject === r.subject);
      if (same.length === 0) return { status: "missing", reason: `Add your ${r.subject} result`, fixIn: "education" };
      const rightLevel = same.filter((s) => !r.level || s.level?.toUpperCase() === r.level.toUpperCase());
      if (rightLevel.length === 0)
        return { status: "not_met", reason: `Level is ${same[0].level ?? "unknown"}, the rule needs ${r.level}`, fixIn: "education" };
      const passing = rightLevel.find((s) => gradeAtLeast(s.grade, r.minGrade) === true);
      if (!passing) {
        const s = rightLevel[0];
        if (gradeAtLeast(s.grade, r.minGrade) === null)
          return { status: "needs_review", reason: "Euni can't compare these grading scales", fixIn: "education" };
        return { status: "not_met", reason: `You have ${s.grade}; the minimum is ${r.minGrade}`, fixIn: "education" };
      }
      return passing.predicted || passing.qual.status !== "completed"
        ? { status: "conditionally_met", reason: `Predicted ${passing.grade}, depends on final results` }
        : { status: "met", reason: `${passing.grade} meets the minimum of ${r.minGrade}` };
    }

    case "language": {
      if (r.exemptIfNative && p.nativeLanguages.includes(r.language))
        return { status: "met", reason: "Exempt: native speaker" };
      if (r.exemptIfInstructionLanguage && p.schools.some((s) => s.languageOfInstruction === r.language))
        return { status: "met", reason: "Exempt through language of instruction" };
      const certs = p.languageCerts.filter((c) => c.language === r.language);
      if (certs.length === 0) return { status: "missing", reason: "Add a language certificate", fixIn: "languages" };
      for (const c of certs) {
        const testOk = r.acceptedTests?.some((t) => t.test === c.test && c.overallScore >= t.minScore);
        const cefrOk = r.minCefr && c.cefr ? cefrAtLeast(c.cefr, r.minCefr) && !r.acceptedTests : false;
        if (testOk || cefrOk) return { status: "met", reason: `${c.test} ${c.overallScore} is accepted` };
      }
      const c = certs[0];
      const t = r.acceptedTests?.find((t) => t.test === c.test);
      const others = r.acceptedTests?.filter((x) => x.test !== c.test).map((x) => `${x.test} ${x.minScore}`) ?? [];
      const gap = t ? `You need ${+(t.minScore - c.overallScore).toFixed(1)} more on ${c.test}` : `${c.test} is not accepted`;
      return { status: "not_met", reason: others.length ? `${gap}, or ${others.join(" / ")}` : gap, fixIn: "languages" };
    }

    case "admission_test": {
      const taken = p.admissionTests.filter((t) => r.tests.some((x) => x.test === t.test));
      if (taken.length === 0)
        return { status: "missing", reason: `Add your ${r.tests.map((t) => t.test).join(" or ")} result`, fixIn: "tests" };
      const ok = taken.find((t) => t.score >= r.tests.find((x) => x.test === t.test)!.minScore);
      return ok
        ? { status: "met", reason: `${ok.test} ${ok.score} meets the minimum` }
        : { status: "not_met", reason: `Score is below the minimum for ${taken[0].test}`, fixIn: "tests" };
    }

    case "essay": {
      const e = p.essays.find((e) => e.promptKey === r.promptKey);
      if (!e) return { status: "missing", reason: "Write an essay for this prompt", fixIn: "essays" };
      const problems: string[] = [];
      if (e.status !== "final") problems.push("draft not final");
      if (r.maxWords && e.wordCount > r.maxWords) problems.push(`${e.wordCount - r.maxWords} words over`);
      if (r.minWords && e.wordCount < r.minWords) problems.push(`${r.minWords - e.wordCount} words short`);
      if (r.language && e.language !== r.language) problems.push(`must be in ${r.language}`);
      return problems.length
        ? { status: "not_met", reason: capitalise(problems.join(" and ")), fixIn: "essays" }
        : { status: "met", reason: "Final essay within limits" };
    }

    case "recommendation": {
      const got = p.recommendations.filter((x) => x.status === "submitted");
      const teachers = got.filter((x) => x.role === "teacher").length;
      if (got.length >= r.min && teachers >= (r.minFromTeacher ?? 0))
        return { status: "met", reason: `${got.length} of ${r.min} received` };
      if (p.recommendations.length === 0)
        return { status: "missing", reason: "Ask your recommenders", fixIn: "recommendations" };
      const extra = teachers < (r.minFromTeacher ?? 0) ? `, at least ${r.minFromTeacher} from a teacher` : "";
      return { status: "not_met", reason: `${got.length} of ${r.min} received${extra}`, fixIn: "recommendations" };
    }

    case "document": {
      const docs = p.documents.filter((d) => d.type === r.documentType);
      if (docs.length === 0) return { status: "missing", reason: `Upload your ${r.documentType}`, fixIn: "documents" };
      const ok = docs.find(
        (d) => (!r.certifiedCopy || d.certifiedCopy) && (!r.officialTranslation || d.officialTranslation),
      );
      if (ok) return { status: "met", reason: "Uploaded" };
      const need = [r.certifiedCopy && "a certified copy", r.officialTranslation && "an official translation"].filter(Boolean);
      return { status: "not_met", reason: `Needs ${need.join(" and ")}`, fixIn: "documents" };
    }

    case "activities":
      return p.activityCount >= r.minCount
        ? { status: "met", reason: `${p.activityCount} activities listed` }
        : { status: p.activityCount === 0 ? "missing" : "not_met", reason: `List at least ${r.minCount} activities`, fixIn: "activities" };

    case "eligibility": {
      if (r.minAge !== undefined) {
        if (!p.birthDate) return { status: "missing", reason: "Add your date of birth", fixIn: "personal" };
        if (ageOn(p.birthDate, r.asOf ?? new Date().toISOString()) < r.minAge)
          return { status: "not_met", reason: `You must be at least ${r.minAge}`, fixIn: "personal" };
      }
      if (r.citizenshipIn) {
        if (p.citizenships.length === 0) return { status: "missing", reason: "Add your citizenship", fixIn: "personal" };
        if (!p.citizenships.some((c) => r.citizenshipIn!.includes(c)))
          return { status: "not_met", reason: "Your citizenship is not eligible", fixIn: "personal" };
      }
      return { status: "met", reason: "Eligible" };
    }

    case "application_question":
      return confirmed(node, p, "Your answer", "application");
    case "fee":
      return confirmed(node, p, `Payment of ${r.amount} ${r.currency}`, "application");
    case "external_step":
      return confirmed(node, p, "This step", "application");
  }
}

function capitalise(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ---------- Step 6: roll up through groups ----------

function rollUp(group: GroupNode, children: NodeResult[], p: ProfileSnapshot): Check {
  const counted = children.filter((c) => c.mandatory && c.status !== "not_applicable");
  if (counted.length === 0) {
    // An "one of" list where none of the options fits the student (for example a
    // Bacalaureat holder facing IB / A-level options) still needs an answer.
    if (group.op === "ANY" && children.length > 0 && p.qualifications.length === 0)
      return { status: "missing", reason: "Add your school qualification", fixIn: "education" };
    if (group.op === "ANY" && children.length > 0 && p.confirmations.includes(group.id))
      return { status: "met", reason: "Equivalent confirmed by you" };
    return group.op === "ANY" && children.length > 0
      ? { status: "needs_review", reason: "None of the listed options matches your qualification. Check the equivalent with the university.", fixIn: "education" }
      : { status: "not_applicable", reason: "Nothing here applies to you" };
  }
  const sorted = [...counted].sort(
    (a, b) => RANK[a.status as keyof typeof RANK] - RANK[b.status as keyof typeof RANK],
  );
  const pick =
    group.op === "ALL"
      ? sorted[sorted.length - 1]
      : group.op === "ANY"
        ? sorted[0]
        : sorted[Math.min((group.n ?? 1) - 1, sorted.length - 1)];
  const status = group.op === "AT_LEAST" && counted.length < (group.n ?? 1) ? "not_met" : pick.status;
  const metCount = counted.filter((c) => bucketOf(c.status) === "met").length;
  const reason =
    group.op === "ALL"
      ? `${metCount} of ${counted.length} met`
      : group.op === "ANY"
        ? bucketOf(status) === "met" || counted.length === 1 ? pick.reason : "Meet any one of these"
        : `${metCount} of at least ${group.n} met`;
  return { status, reason, fixIn: bucketOf(status) === "outstanding" ? pick.fixIn : undefined };
}

// ---------- Public API ----------

export function evaluateNode(node: RequirementNode, p: ProfileSnapshot): NodeResult {
  if (node.kind === "rule") {
    const c: Check = applies(node.appliesTo, p)
      ? checkRule(node, p)
      : { status: "not_applicable", reason: "Does not apply to you" };
    return { id: node.id, label: node.label, mandatory: node.mandatory, bucket: bucketOf(c.status), ...c };
  }
  const children = node.children.map((ch) => evaluateNode(ch, p));
  const c = rollUp(node, children, p);
  return { id: node.id, label: node.label, mandatory: node.mandatory, bucket: bucketOf(c.status), children, ...c };
}

/**
 * Evaluate a programme intake's requirement tree. The root is an ALL group;
 * its direct children are the items the student sees in their checklist.
 */
export function evaluate(root: GroupNode, p: ProfileSnapshot): EvaluationSummary {
  const result = evaluateNode(root, p);
  // Counts cover mandatory items only; optional ones are shown but never block.
  const mandatory = (result.children ?? []).filter((c) => c.bucket !== "hidden" && c.mandatory);
  return {
    root: result,
    metCount: mandatory.filter((c) => c.bucket === "met").length,
    outstandingCount: mandatory.filter((c) => c.bucket === "outstanding").length,
    // No requirements entered means "unknown", never "ready".
    ready: mandatory.length > 0 && mandatory.every((c) => c.bucket === "met"),
  };
}
