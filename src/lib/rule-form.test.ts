import { describe, expect, it } from "vitest";
import { describeRule, parseTests, ruleFromForm } from "./rule-form";

const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("admin rule forms", () => {
  it("parses test lists written in plain text", () => {
    expect(parseTests("IELTS 6.5; TOEFL iBT 90")).toEqual([
      { test: "IELTS", minScore: 6.5 },
      { test: "TOEFL iBT", minScore: 90 },
    ]);
    expect(() => parseTests("IELTS")).toThrow(/name score/);
  });

  it("builds a language rule from form fields", () => {
    const r = ruleFromForm("language", fd({ language: "EN", minCefr: "B2", tests: "IELTS 6,5", exemptIfNative: "on" }));
    expect(r).toEqual({
      type: "language", language: "en", minCefr: "B2",
      acceptedTests: [{ test: "IELTS", minScore: 6.5 }],
      exemptIfInstructionLanguage: false, exemptIfNative: true,
    });
    expect(describeRule(r)).toBe("EN at B2 · tests: IELTS 6.5 · exempt if native");
  });

  it("explains missing input in plain words", () => {
    expect(() => ruleFromForm("qualification", fd({}))).toThrow("Tick at least one accepted qualification");
    expect(() => ruleFromForm("min_overall", fd({ qualificationType: "ib_diploma" }))).toThrow("Enter the minimum result");
  });

  it("min overall without a qualification uses the normalised score", () => {
    expect(ruleFromForm("min_overall", fd({ minNormalised: "75" }))).toEqual({ type: "min_overall", minNormalised: 75 });
  });
});
