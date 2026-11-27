import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { appUrl, devPreview, sendEmail } from "./email";
import { hashToken, newToken } from "./tokens";

/**
 * Sign-in by emailed link (no passwords). The link opens a page with a
 * "Sign in" button, so email scanners that open links can't use up the token.
 * The session cookie holds a random token; the database stores only its hash.
 */
const COOKIE = "euni_session";
const LINK_MINUTES = 15;
const SESSION_DAYS = 30;
const MAX_LINKS_PER_HOUR = 5;

/** Minimum age to use Euni (data model decision: 16, so no guardian consent is needed). */
export const MIN_AGE = 16;

export async function sendLoginLink(email: string): Promise<{ devLink?: string }> {
  const clean = email.trim().toLowerCase();
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.loginTokens)
    .where(and(eq(schema.loginTokens.email, clean), gt(schema.loginTokens.createdAt, sql`now() - interval '1 hour'`)));
  if (n >= MAX_LINKS_PER_HOUR) throw new Error("Too many sign-in links requested. Try again in an hour.");

  const { token, hash } = newToken();
  await db.insert(schema.loginTokens).values({
    tokenHash: hash,
    email: clean,
    expiresAt: new Date(Date.now() + LINK_MINUTES * 60_000),
  });
  const link = appUrl(`/auth/verify?token=${token}`);
  await sendEmail(
    clean,
    "Your Euni sign-in link",
    `Hi,\n\nUse this link to sign in to Euni. It works once and expires in ${LINK_MINUTES} minutes:\n\n${link}\n\nIf you didn't ask for it, you can ignore this email.\n\nEuni`,
  );
  return devPreview() ? { devLink: link } : {};
}

/** Use a sign-in link once and start a session. Returns false if the link is invalid or expired. */
export async function redeemLoginLink(token: string): Promise<boolean> {
  const [row] = await db
    .update(schema.loginTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(schema.loginTokens.tokenHash, hashToken(token)), isNull(schema.loginTokens.usedAt), gt(schema.loginTokens.expiresAt, new Date())))
    .returning();
  if (!row) return false;

  let [student] = await db.select().from(schema.students).where(eq(schema.students.email, row.email));
  if (!student) [student] = await db.insert(schema.students).values({ email: row.email }).returning();

  const s = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.insert(schema.sessions).values({ tokenHash: s.hash, studentId: student.id, expiresAt });
  (await cookies()).set(COOKIE, s.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
  return true;
}

export async function currentStudent() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db
    .select({ student: schema.students })
    .from(schema.sessions)
    .innerJoin(schema.students, eq(schema.sessions.studentId, schema.students.id))
    .where(and(eq(schema.sessions.tokenHash, hashToken(token)), gt(schema.sessions.expiresAt, new Date())));
  return row?.student ?? null;
}

/** True once the student gave their date of birth and accepted the terms. */
export async function isOnboarded(studentId: string, birthDate: string | null) {
  if (!birthDate) return false;
  const [terms] = await db
    .select()
    .from(schema.consents)
    .where(and(eq(schema.consents.studentId, studentId), eq(schema.consents.kind, "terms"), isNull(schema.consents.withdrawnAt)));
  return !!terms;
}

export async function requireStudent({ allowNotOnboarded = false } = {}) {
  const s = await currentStudent();
  if (!s) redirect("/login");
  if (!allowNotOnboarded && !(await isOnboarded(s.id, s.birthDate))) redirect("/welcome");
  return s;
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, hashToken(token)));
  jar.delete(COOKIE);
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
