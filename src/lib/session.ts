import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

/**
 * DEV-ONLY session: a cookie holding the student id, set by entering an email.
 * There is no password and no email verification. Replace with Auth.js
 * magic-link sign-in before any real student uses Euni (see the architecture doc).
 */
const COOKIE = "euni_student";

export async function currentStudent() {
  const id = (await cookies()).get(COOKIE)?.value;
  if (!id) return null;
  const [s] = await db.select().from(schema.students).where(eq(schema.students.id, id));
  return s ?? null;
}

export async function requireStudent() {
  const s = await currentStudent();
  if (!s) redirect("/login");
  return s;
}

export async function signInAs(email: string) {
  const clean = email.trim().toLowerCase();
  let [s] = await db.select().from(schema.students).where(eq(schema.students.email, clean));
  if (!s) [s] = await db.insert(schema.students).values({ email: clean }).returning();
  (await cookies()).set(COOKIE, s.id, { httpOnly: true, sameSite: "lax", path: "/" });
}

export async function signOut() {
  (await cookies()).delete(COOKIE);
}

/** Team members allowed into /admin, from the ADMIN_EMAILS setting (comma separated). */
export function isAdmin(email: string | undefined | null) {
  const allowed = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return !!email && allowed.includes(email.toLowerCase());
}

export async function requireAdmin() {
  const s = await requireStudent();
  if (!isAdmin(s.email)) redirect("/");
  return s;
}
