import { prisma } from "@/lib/db";

/** Seed reference tables that resetDb() must keep. Extend as models are added. */
export const REFERENCE_TABLES = ["Category", "Region", "Town"];

/** Truncates every table except migrations and the reference tables above. */
export async function resetDb(): Promise<void> {
  const [{ db }] = await prisma.$queryRaw<{ db: string }[]>`SELECT current_database() AS db`;
  if (!/_(test|e2e)$/.test(db)) {
    throw new Error(`resetDb refused: database "${db}" does not end in _test or _e2e`);
  }
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'`;
  const tables = rows
    .map((r) => r.tablename)
    .filter((t) => t !== "_prisma_migrations" && !REFERENCE_TABLES.includes(t));
  if (tables.length === 0) return;
  const list = tables.map((t) => `"public"."${t}"`).join(", ");
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}
