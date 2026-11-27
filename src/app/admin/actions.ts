"use server";
import { userMessage } from "@/lib/errors";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import type { AppliesTo, QualificationType, RuleType } from "@/engine/types";
import { EU_EEA } from "@/engine/evaluate";
import { QUALIFICATION_TYPES, ruleFromForm } from "@/lib/rule-form";
import { requireAdmin } from "@/lib/session";

// ---------- helpers ----------

const s = (fd: FormData, k: string) => {
  const v = String(fd.get(k) ?? "").trim();
  return v === "" ? null : v;
};
const n = (fd: FormData, k: string) => {
  const v = s(fd, k);
  if (v === null) return null;
  const x = Number(v.replace(",", "."));
  if (Number.isNaN(x)) throw new Error(`"${k}" must be a number`);
  return x;
};
const req = (fd: FormData, k: string, label: string) => {
  const v = s(fd, k);
  if (!v) throw new Error(`${label} is required`);
  return v;
};
const today = () => new Date().toISOString().slice(0, 10);
const slugify = (x: string) => x.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const sourced = (fd: FormData) => ({ sourceUrl: s(fd, "sourceUrl"), verifiedAt: s(fd, "verifiedAt") });

/**
 * Run an admin change, then go back to the page it came from. Errors are shown
 * on that page in plain words instead of crashing, since the team doesn't code.
 */
async function run(fd: FormData, fn: () => Promise<string | void>) {
  await requireAdmin();
  const back = String(fd.get("back") ?? "/admin");
  let target = back;
  try {
    const next = await fn();
    if (next) target = next;
  } catch (e) {
    const msg = userMessage(e);
    target = `${back}${back.includes("?") ? "&" : "?"}error=${encodeURIComponent(msg)}`;
  }
  revalidatePath("/", "layout");
  redirect(target);
}

// ---------- universities ----------

export async function saveUniversity(fd: FormData) {
  await run(fd, async () => {
    const id = s(fd, "id");
    const name = req(fd, "name", "Name");
    const values = {
      name,
      localName: s(fd, "localName"),
      country: req(fd, "country", "Country").toUpperCase(),
      city: req(fd, "city", "City"),
      website: s(fd, "website"),
      applicationPortal: s(fd, "applicationPortal"),
      admissionSummary: s(fd, "admissionSummary"),
      ...sourced(fd),
    };
    if (id) {
      await db.update(schema.universities).set(values).where(eq(schema.universities.id, id));
    } else {
      const [u] = await db.insert(schema.universities).values({ ...values, slug: `${slugify(name)}-${Date.now().toString(36)}` }).returning();
      return `/admin/universities/${u.id}`;
    }
  });
}

export async function deleteUniversity(fd: FormData) {
  await run(fd, async () => {
    await db.delete(schema.universities).where(eq(schema.universities.id, req(fd, "id", "id")));
    return "/admin";
  });
}

// ---------- programmes ----------

export async function saveProgramme(fd: FormData) {
  await run(fd, async () => {
    const id = s(fd, "id");
    const values = {
      name: req(fd, "name", "Programme name"),
      degreeType: s(fd, "degreeType") ?? "bachelor",
      teachingLanguages: (s(fd, "teachingLanguages") ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean),
      durationYears: n(fd, "durationYears"),
      ects: n(fd, "ects"),
      selectionType: s(fd, "selectionType"),
      places: n(fd, "places"),
      city: s(fd, "city"),
      notes: s(fd, "notes"),
      ...sourced(fd),
    };
    if (id) await db.update(schema.programmes).set(values).where(eq(schema.programmes.id, id));
    else await db.insert(schema.programmes).values({ ...values, universityId: req(fd, "universityId", "University") });
  });
}

export async function deleteProgramme(fd: FormData) {
  await run(fd, async () => {
    await db.delete(schema.programmes).where(eq(schema.programmes.id, req(fd, "id", "id")));
  });
}

// ---------- intakes and fees ----------

export async function saveIntake(fd: FormData) {
  await run(fd, async () => {
    const id = s(fd, "id");
    const values = {
      label: s(fd, "label"),
      startDate: s(fd, "startDate"),
      applicationOpens: s(fd, "applicationOpens"),
      applicationCloses: s(fd, "applicationCloses"),
      applicationRoute: s(fd, "applicationRoute"),
      applicationFee: n(fd, "applicationFee"),
      requirementsComplete: fd.get("requirementsComplete") === "on",
      ...sourced(fd),
    };
    if (!values.label && !values.startDate) throw new Error("Give the intake a name (e.g. Entry 2027-28) or a start date");
    if (id) {
      await db.update(schema.intakes).set(values).where(eq(schema.intakes.id, id));
    } else {
      const [i] = await db.insert(schema.intakes).values({ ...values, programmeId: req(fd, "programmeId", "Programme") }).returning();
      return `/admin/intakes/${i.id}`;
    }
  });
}

export async function deleteIntake(fd: FormData) {
  await run(fd, async () => {
    await db.delete(schema.intakes).where(eq(schema.intakes.id, req(fd, "id", "id")));
    return s(fd, "after") ?? "/admin";
  });
}

export async function addFee(fd: FormData) {
  await run(fd, async () => {
    const amount = n(fd, "amount");
    if (amount === null) throw new Error("Amount is required (0 for free)");
    const intakeId = s(fd, "intakeId");
    const universityId = s(fd, "universityId");
    if (!intakeId && !universityId) throw new Error("Fee needs an intake or a university");
    await db.insert(schema.tuitionFees).values({
      intakeId,
      universityId: intakeId ? null : universityId,
      academicYear: s(fd, "academicYear"),
      note: s(fd, "note"),
      feeCategory: req(fd, "feeCategory", "Fee category"),
      amount,
      currency: s(fd, "currency") ?? "EUR",
      period: s(fd, "period") ?? "year",
      ...sourced(fd),
    });
  });
}

export async function deleteFee(fd: FormData) {
  await run(fd, async () => {
    await db.delete(schema.tuitionFees).where(eq(schema.tuitionFees.id, req(fd, "id", "id")));
  });
}

// ---------- scholarships ----------

export async function saveScholarship(fd: FormData) {
  await run(fd, async () => {
    const id = s(fd, "id");
    const values = {
      name: req(fd, "name", "Name"),
      provider: s(fd, "provider") ?? "university",
      coverage: s(fd, "coverage") ?? "tuition_waiver",
      amount: s(fd, "amount"),
      deadline: s(fd, "deadline"),
      deadlineNote: s(fd, "deadlineNote"),
      separateApplication: fd.get("separateApplication") === "on",
      conditions: s(fd, "conditions"),
      link: s(fd, "link"),
      ...sourced(fd),
    };
    if (id) await db.update(schema.scholarships).set(values).where(eq(schema.scholarships.id, id));
    else await db.insert(schema.scholarships).values({ ...values, universityId: req(fd, "universityId", "University") });
  });
}

export async function deleteScholarship(fd: FormData) {
  await run(fd, async () => {
    await db.delete(schema.scholarships).where(eq(schema.scholarships.id, req(fd, "id", "id")));
  });
}

// ---------- requirements ----------

function appliesToFromForm(fd: FormData): AppliesTo | null {
  const quals = QUALIFICATION_TYPES.filter((q) => fd.get(`only_${q}`) === "on") as QualificationType[];
  const a: AppliesTo = {};
  if (fd.get("onlyNonEu") === "on") a.citizenshipNotIn = EU_EEA;
  if (fd.get("onlyEu") === "on") a.citizenshipIn = EU_EEA;
  if (quals.length) a.qualificationType = quals;
  return Object.keys(a).length ? a : null;
}

export async function saveRequirement(fd: FormData) {
  await run(fd, async () => {
    const id = s(fd, "id");
    const kind = req(fd, "kind", "Kind");
    const base = {
      label: req(fd, "label", "Label"),
      description: s(fd, "description"),
      mandatory: fd.get("mandatory") === "on",
      parentId: s(fd, "parentId"),
      sortOrder: n(fd, "sortOrder") ?? 0,
      dueDate: s(fd, "dueDate"),
      ...sourced(fd),
    };
    if (id && base.parentId === id) throw new Error("A group can't contain itself");
    const values =
      kind === "group"
        ? { ...base, kind, op: req(fd, "op", "Group type"), n: n(fd, "n"), rule: null, appliesTo: null }
        : { ...base, kind, op: null, n: null, rule: ruleFromForm(req(fd, "ruleType", "Requirement kind") as RuleType, fd), appliesTo: appliesToFromForm(fd) };
    if (kind === "group" && values.op === "AT_LEAST" && !values.n) throw new Error('"At least" groups need a number');
    if (id) await db.update(schema.requirements).set(values).where(eq(schema.requirements.id, id));
    else await db.insert(schema.requirements).values({ ...values, intakeId: req(fd, "intakeId", "Intake") });
    return s(fd, "after") ?? undefined;
  });
}

export async function deleteRequirement(fd: FormData) {
  await run(fd, async () => {
    await db.delete(schema.requirements).where(eq(schema.requirements.id, req(fd, "id", "id")));
  });
}

// ---------- "checked today" shortcut ----------

const VERIFIABLE = {
  university: schema.universities,
  programme: schema.programmes,
  intake: schema.intakes,
  scholarship: schema.scholarships,
} as const;

export async function markChecked(fd: FormData) {
  await run(fd, async () => {
    const t = VERIFIABLE[req(fd, "table", "table") as keyof typeof VERIFIABLE];
    if (!t) throw new Error("Unknown item");
    await db.update(t).set({ verifiedAt: today() }).where(eq(t.id, req(fd, "id", "id")));
  });
}
