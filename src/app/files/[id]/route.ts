import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { currentStudent } from "@/lib/session";
import { readFileBytes } from "@/lib/storage";

/** Serves a stored file only to the student who owns it. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await currentStudent();
  if (!me) return new Response("Sign in first", { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const [doc] = await db.select().from(schema.documents).where(and(eq(schema.documents.id, id), eq(schema.documents.studentId, me.id)));
  if (!doc) return new Response("Not found", { status: 404 });
  const bytes = await readFileBytes(doc.storageKey);
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": doc.contentType ?? "application/octet-stream",
      "Content-Disposition": `inline; filename="${doc.fileName.replace(/[^\w.\- ]/g, "_")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
