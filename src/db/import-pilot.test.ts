import { describe, expect, it, vi } from "vitest";

vi.mock("./index", () => ({ db: {}, schema: {} })); // pure helpers only, no database
const { deadlineFor, rulesFor, slugify } = await import("./import-pilot");

describe("pilot data importer helpers", () => {
  it("turns deadlines in words into dates for 2027 entry", () => {
    expect(deadlineFor("15 January", 2027)).toBe("2027-01-15");
    expect(deadlineFor("1 November", 2027)).toBe("2026-11-01");
    expect(deadlineFor("commonly 1 May", 2027)).toBeNull();
  });

  it("makes stable slugs from names with accents", () => {
    expect(slugify("Babeș-Bolyai University")).toBe("babes-bolyai-university");
  });

  it("only creates rules that the research stated clearly", () => {
    const rules = rulesFor(
      { name: "ASE", country: "RO", city: "Bucharest", requirements: { essays: "motivation essay 300-500 words", language_tests: "IELTS 6.0, TOEFL 87 or online test" } },
      { name: "Business" },
    );
    expect(rules.map((r) => r.rule)).toEqual([
      { type: "essay", promptKey: "ase-statement", language: "en", minWords: 300, maxWords: 500 },
      { type: "language", language: "en", minCefr: undefined, acceptedTests: [{ test: "IELTS", minScore: 6 }, { test: "TOEFL iBT", minScore: 87 }], exemptIfInstructionLanguage: true, exemptIfNative: true },
    ]);
  });

  it("limits a non-EU personal statement to non-EU students", () => {
    const [essay, letters] = rulesFor({ name: "Galway", country: "IE", city: "Galway", requirements: { essays: "personal statement (non-EU)", letters: 2 } }, { name: "X" });
    expect(essay.appliesTo?.citizenshipNotIn).toContain("RO");
    expect(letters.rule).toEqual({ type: "recommendation", min: 2 });
  });
});
