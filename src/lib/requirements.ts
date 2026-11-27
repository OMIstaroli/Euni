import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { GroupNode, RequirementNode } from "@/engine";

type Row = typeof schema.requirements.$inferSelect;

/** Turn the flat requirements table into the tree the engine expects. */
export function buildTree(rows: Row[], label = "All requirements"): GroupNode {
  const byParent = new Map<string | null, Row[]>();
  for (const r of rows) {
    const k = r.parentId ?? null;
    byParent.set(k, [...(byParent.get(k) ?? []), r]);
  }
  const toNode = (r: Row): RequirementNode =>
    r.kind === "group"
      ? {
          kind: "group",
          id: r.id,
          label: r.label,
          op: (r.op ?? "ALL") as GroupNode["op"],
          n: r.n ?? undefined,
          mandatory: r.mandatory,
          children: (byParent.get(r.id) ?? []).map(toNode),
        }
      : {
          kind: "rule",
          id: r.id,
          label: r.label,
          mandatory: r.mandatory,
          appliesTo: r.appliesTo ?? undefined,
          rule: r.rule!,
        };
  return { kind: "group", id: "root", label, op: "ALL", mandatory: true, children: (byParent.get(null) ?? []).map(toNode) };
}

export async function loadRequirementTree(intakeId: string): Promise<GroupNode> {
  const rows = await db
    .select()
    .from(schema.requirements)
    .where(eq(schema.requirements.intakeId, intakeId))
    .orderBy(asc(schema.requirements.sortOrder));
  return buildTree(rows);
}
