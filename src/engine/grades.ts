import { CEFR_LEVELS, type Cefr, type QualificationType } from "./types";

/**
 * Grade comparison in the ORIGINAL scale. We only fall back to the normalised
 * score when a rule is written in normalised terms.
 */

const A_LEVEL_ORDER = ["A*", "A", "B", "C", "D", "E"]; // best first

function aLevelRank(g: string): number {
  const i = A_LEVEL_ORDER.indexOf(g.trim().toUpperCase());
  return i === -1 ? Number.POSITIVE_INFINITY : i;
}

/** Irish Leaving Certificate: H1 (best) .. H8, O1 .. O8. Higher level beats ordinary. */
function irishRank(g: string): number | null {
  const m = /^([HO])([1-8])$/i.exec(g.trim());
  if (!m) return null;
  return (m[1].toUpperCase() === "H" ? 0 : 8) + Number(m[2]);
}

/** Returns true when `have` is at least as good as `need`. Null when the scales don't match. */
export function gradeAtLeast(have: string, need: string): boolean | null {
  const hn = Number(have);
  const nn = Number(need);
  if (!Number.isNaN(hn) && !Number.isNaN(nn)) return hn >= nn;

  const hi = irishRank(have);
  const ni = irishRank(need);
  if (hi !== null && ni !== null) return hi <= ni;

  const ha = aLevelRank(have);
  const na = aLevelRank(need);
  if (Number.isFinite(ha) && Number.isFinite(na)) return ha <= na;

  return null;
}

/** "A*AB" -> ["A*","A","B"] */
export function splitALevelSet(s: string): string[] {
  return s.toUpperCase().match(/A\*|[A-E]/g) ?? [];
}

/** A-level set comparison: sort both best-first and require each grade to match or beat its pair. */
export function aLevelSetAtLeast(have: string, need: string): boolean {
  const h = splitALevelSet(have).sort((a, b) => aLevelRank(a) - aLevelRank(b));
  const n = splitALevelSet(need).sort((a, b) => aLevelRank(a) - aLevelRank(b));
  if (h.length < n.length) return false;
  return n.every((g, i) => aLevelRank(h[i]) <= aLevelRank(g));
}

export function overallAtLeast(type: QualificationType, have: string, need: string): boolean | null {
  if (type === "a_levels") return aLevelSetAtLeast(have, need);
  return gradeAtLeast(have, need);
}

export function cefrAtLeast(have: Cefr, need: Cefr): boolean {
  return CEFR_LEVELS.indexOf(have) >= CEFR_LEVELS.indexOf(need);
}

/** Age in whole years on a given date. */
export function ageOn(birthDate: string, on: string): number {
  const b = new Date(birthDate);
  const d = new Date(on);
  let age = d.getUTCFullYear() - b.getUTCFullYear();
  const m = d.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && d.getUTCDate() < b.getUTCDate())) age--;
  return age;
}
