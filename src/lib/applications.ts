import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { evaluate, type EvaluationSummary, type NodeResult } from "@/engine";
import { loadProfileSnapshot } from "./profile";
import { loadRequirementTree } from "./requirements";

function flatten(n: NodeResult): NodeResult[] {
  return [n, ...(n.children ?? []).flatMap(flatten)];
}

/** Evaluate one application, store each result with a timestamp, and return the summary. */
export async function evaluateApplication(applicationId: string): Promise<EvaluationSummary> {
  const [app] = await db.select().from(schema.applications).where(eq(schema.applications.id, applicationId));
  if (!app) throw new Error("Application not found");
  const confirmed = await db
    .select({ id: schema.confirmations.requirementId })
    .from(schema.confirmations)
    .where(eq(schema.confirmations.applicationId, applicationId));

  const [profile, tree] = await Promise.all([
    loadProfileSnapshot(app.studentId, confirmed.map((c) => c.id)),
    loadRequirementTree(app.intakeId),
  ]);
  const summary = evaluate(tree, profile);

  const rows = flatten(summary.root)
    .filter((r) => r.id !== "root")
    .map((r) => ({ applicationId, requirementId: r.id, status: r.status, reason: r.reason }));
  if (rows.length) {
    await db
      .insert(schema.requirementResults)
      .values(rows)
      .onConflictDoUpdate({
        target: [schema.requirementResults.applicationId, schema.requirementResults.requirementId],
        set: { status: sql`excluded.status`, reason: sql`excluded.reason`, evaluatedAt: sql`now()` },
      });
  }
  return summary;
}

export async function toggleConfirmation(applicationId: string, requirementId: string) {
  const where = and(
    eq(schema.confirmations.applicationId, applicationId),
    eq(schema.confirmations.requirementId, requirementId),
  );
  const existing = await db.select().from(schema.confirmations).where(where);
  if (existing.length) await db.delete(schema.confirmations).where(where);
  else await db.insert(schema.confirmations).values({ applicationId, requirementId });
}
