"use server";
import { userMessage } from "@/lib/errors";

import { and, eq, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { saveFile } from "@/lib/storage";
import { hashToken } from "@/lib/tokens";

/** Recommenders have no account: the secret link is their access, valid until they submit or decline. */
async function openRequest(token: string) {
  const [rec] = await db
    .select()
    .from(schema.recommendations)
    .where(and(eq(schema.recommendations.submitToken, hashToken(token)), isNull(schema.recommendations.submittedAt), isNull(schema.recommendations.declinedAt)));
  return rec;
}

export async function submitLetter(fd: FormData) {
  const token = String(fd.get("token") ?? "");
  const back = `/recommend/${token}`;
  let target = `${back}?done=submitted`;
  try {
    const rec = await openRequest(token);
    if (!rec) throw new Error("This link is no longer valid");
    const text = String(fd.get("letterText") ?? "").trim();
    const file = fd.get("file");
    const hasFile = file instanceof File && file.size > 0;
    if (!text && !hasFile) throw new Error("Upload your letter or write it in the box");
    let letterDocumentId: string | null = null;
    if (hasFile) {
      const saved = await saveFile(rec.studentId, file);
      const [doc] = await db
        .insert(schema.documents)
        .values({ studentId: rec.studentId, type: "recommendation", fileName: file.name.slice(0, 200), storageKey: saved.key, contentType: saved.contentType, sizeBytes: saved.size })
        .returning();
      letterDocumentId = doc.id;
    }
    await db
      .update(schema.recommendations)
      .set({ status: "submitted", submittedAt: new Date(), letterText: text || null, letterDocumentId, submitToken: null })
      .where(eq(schema.recommendations.id, rec.id));
  } catch (e) {
    target = `${back}?error=${encodeURIComponent(userMessage(e))}`;
  }
  redirect(target);
}

export async function declineLetter(fd: FormData) {
  const token = String(fd.get("token") ?? "");
  const rec = await openRequest(token);
  if (rec) {
    await db
      .update(schema.recommendations)
      .set({ status: "declined", declinedAt: new Date(), submitToken: null })
      .where(eq(schema.recommendations.id, rec.id));
  }
  redirect(`/recommend/${token}?done=declined`);
}
