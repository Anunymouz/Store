import { prisma } from "@/lib/db";

/** Seed reference tables that resetDb() must keep. Extend as models are added. */
export const REFERENCE_TABLES = ["Category", "Region", "Town"];

/** Truncates every table except migrations and the reference tables above. */
export async function resetDb(): Promise<void> {
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'`;
  const tables = rows
    .map((r) => r.tablename)
    .filter((t) => t !== "_prisma_migrations" && !REFERENCE_TABLES.includes(t));
  if (tables.length === 0) return;
  const list = tables.map((t) => `"public"."${t}"`).join(", ");
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}
