import { execSync } from "node:child_process";

// Non-destructive: applies pending migrations and seeds reference data.
export default function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL is not set");
  const opts = { stdio: "inherit", env: { ...process.env, DATABASE_URL: url } } as const;
  execSync("pnpm exec prisma migrate deploy", opts);
  execSync("pnpm exec prisma db seed", opts);
}
