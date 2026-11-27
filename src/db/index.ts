import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL ?? "postgres://euni:euni@localhost:5432/euni";

// Reuse one connection pool across hot reloads in development.
const g = globalThis as unknown as { _euniSql?: ReturnType<typeof postgres> };
// prepare: false works with connection poolers (Neon's pooled URL, PgBouncer).
const sql = g._euniSql ?? postgres(url, { max: process.env.VERCEL ? 1 : 10, prepare: false });
if (process.env.NODE_ENV !== "production") g._euniSql = sql;

export const db = drizzle(sql, { schema });
export { schema };
