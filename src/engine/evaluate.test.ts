import { describe, expect, it } from "vitest";
import { evaluate, evaluateNode } from "./evaluate";
import type { GroupNode, ProfileSnapshot, RuleNode } from "./types";

const empty: ProfileSnapshot = {
  citizenships: ["RO"],
  nativeLanguages: ["ro"],
  schools: [],
  qualifications: [],
  languageCerts: [],
  admissionTests: [],
  essays: [],
  recommendations: [],
  documents: [],
  activityCount: 0,
  awardCount: 0,
  confirmations: [],
};
const profile = (p: Partial<ProfileSnapshot>): ProfileSnapshot => ({ ...empty, ...p });
const rule = (r: RuleNode["rule"], extra: Partial<RuleNode> = {}): RuleNode => ({
  kind: "rule", id: "r1", label: "test", mandatory: true, rule: r, ...extra,
});

// These mirror the worked examples in the Euni data model doc.
describe("worked examples from the data model", () => {
  const english = rule({
    type: "language", language: "en",
    acceptedTests: [{ test: "IELTS", minScore: 6.5 }, { test: "TOEFL iBT", minScore: 90 }],
    exemptIfInstructionLanguage: true,
  });

  it("IELTS 6.0, school taught in Italian -> not met with the gap", () => {
    const r = evaluateNode(english, profile({
      schools: [{ languageOfInstruction: "it" }],
      languageCerts: [{ language: "en", test: "IELTS", overallScore: 6.0 }],
    }));
    expect(r.status).toBe("not_met");
    expect(r.reason).toBe("You need 0.5 more on IELTS, or TOEFL iBT 90");
  });

  it("no test, school taught in English -> met through exemption", () => {
    const r = evaluateNode(english, profile({ schools: [{ languageOfInstruction: "en" }] }));
    expect(r.status).toBe("met");
    expect(r.reason).toMatch(/language of instruction/);
  });

  it("ANY of IB 32 / A levels AAB / Maturita 80, with IB predicted 34 -> conditionally met", () => {
    const group: GroupNode = {
      kind: "group", id: "g", label: "Academic", op: "ANY", mandatory: true,
      children: [
        rule({ type: "min_overall", qualificationType: "ib_diploma", min: "32" }, { id: "ib" }),
        rule({ type: "min_overall", qualificationType: "a_levels", min: "AAB" }, { id: "al" }),
        rule({ type: "min_overall", qualificationType: "it_maturita", min: "80" }, { id: "it" }),
      ],
    };
    const r = evaluateNode(group, profile({
      qualifications: [{ type: "ib_diploma", status: "predicted", overallResult: "34", subjects: [] }],
    }));
    expect(r.status).toBe("conditionally_met");
    expect(r.bucket).toBe("met");
  });

  it("Maths HL 6 with IB Maths SL 7 -> not met, wrong level", () => {
    const r = evaluateNode(
      rule({ type: "subject_result", subject: "mathematics", level: "HL", minGrade: "6" }),
      profile({ qualifications: [{ type: "ib_diploma", status: "completed", subjects: [
        { subject: "mathematics", level: "SL", grade: "7", predicted: false },
      ] }] }),
    );
    expect(r.status).toBe("not_met");
    expect(r.reason).toMatch(/SL.*HL/);
  });

  it("essay draft of 620 words with a 500 limit -> outstanding", () => {
    const r = evaluateNode(
      rule({ type: "essay", promptKey: "motivation", language: "en", maxWords: 500 }),
      profile({ essays: [{ promptKey: "motivation", language: "en", wordCount: 620, status: "draft" }] }),
    );
    expect(r.bucket).toBe("outstanding");
    expect(r.reason).toBe("Draft not final and 120 words over");
  });

  it("2 recommendations, one teacher submitted, one counsellor opened -> 1 of 2", () => {
    const r = evaluateNode(
      rule({ type: "recommendation", min: 2, minFromTeacher: 1 }),
      profile({ recommendations: [
        { role: "teacher", status: "submitted" },
        { role: "counsellor", status: "opened" },
      ] }),
    );
    expect(r.status).toBe("not_met");
    expect(r.reason).toBe("1 of 2 received");
  });

  it("interview with nothing recorded -> needs review, then met once confirmed", () => {
    const interview = rule({ type: "external_step" }, { id: "interview" });
    expect(evaluateNode(interview, empty).status).toBe("needs_review");
    expect(evaluateNode(interview, profile({ confirmations: ["interview"] })).status).toBe("met");
  });
});

describe("rules engine details", () => {
  it("A-level grade sets compare pairwise", () => {
    const r = rule({ type: "min_overall", qualificationType: "a_levels", min: "AAB" });
    const withSet = (s: string) => profile({ qualifications: [{ type: "a_levels", status: "completed", overallResult: s, subjects: [] }] });
    expect(evaluateNode(r, withSet("A*BB")).status).toBe("not_met");
    expect(evaluateNode(r, withSet("A*AB")).status).toBe("met");
  });

  it("Irish Leaving Cert H-grades: lower number is better", () => {
    const r = rule({ type: "subject_result", subject: "mathematics", minGrade: "H3" });
    const p = profile({ qualifications: [{ type: "irish_leaving_cert", status: "completed", subjects: [
      { subject: "mathematics", level: "higher", grade: "H2", predicted: false },
    ] }] });
    expect(evaluateNode(r, p).status).toBe("met");
  });

  it("applies-to: non-EU rule is hidden for an EU citizen", () => {
    const r = rule({ type: "document", documentType: "passport" }, { appliesTo: { citizenshipNotIn: ["RO", "IT"] } });
    expect(evaluateNode(r, empty).bucket).toBe("hidden");
  });

  it("missing data links to the right profile section", () => {
    const r = evaluateNode(rule({ type: "qualification", acceptedTypes: ["ib_diploma"] }), empty);
    expect(r).toMatchObject({ status: "missing", fixIn: "education" });
  });

  it("summary counts top-level items and ignores optional ones for readiness", () => {
    const root: GroupNode = {
      kind: "group", id: "root", label: "All", op: "ALL", mandatory: true,
      children: [
        rule({ type: "activities", minCount: 1 }, { id: "a" }),
        rule({ type: "document", documentType: "portfolio" }, { id: "b", mandatory: false }),
      ],
    };
    const s = evaluate(root, profile({ activityCount: 3 }));
    expect(s).toMatchObject({ metCount: 1, outstandingCount: 0, ready: true });
    expect(s.root.children?.[1].bucket).toBe("outstanding");
  });

  it("AT_LEAST n takes the nth best child", () => {
    const g: GroupNode = {
      kind: "group", id: "g", label: "Two of", op: "AT_LEAST", n: 2, mandatory: true,
      children: [
        rule({ type: "activities", minCount: 1 }, { id: "a" }),
        rule({ type: "document", documentType: "cv" }, { id: "b" }),
        rule({ type: "external_step" }, { id: "c" }),
      ],
    };
    expect(evaluateNode(g, profile({ activityCount: 1 })).status).toBe("needs_review");
    expect(evaluateNode(g, profile({ activityCount: 1, confirmations: ["c"] })).status).toBe("met");
  });

  it("ANY group where no option fits the student's qualification -> needs review, not hidden", () => {
    const g: GroupNode = {
      kind: "group", id: "g", label: "Maths: one of", op: "ANY", mandatory: true,
      children: [
        rule({ type: "subject_result", subject: "mathematics", minGrade: "5", level: "HL", qualificationType: "ib_diploma" }, { id: "ib" }),
        rule({ type: "subject_result", subject: "mathematics", minGrade: "B", qualificationType: "a_levels" }, { id: "al" }),
      ],
    };
    const r = evaluateNode(g, profile({ qualifications: [{ type: "ro_bacalaureat", status: "in_progress", subjects: [] }] }));
    expect(r).toMatchObject({ status: "needs_review", bucket: "outstanding", fixIn: "education" });
  });
});
