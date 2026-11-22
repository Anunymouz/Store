import { normalizeGhanaPhone } from "../src/lib/phone";
import { grantPlan } from "../src/lib/entitlements";
import { prisma } from "../src/lib/db";

function fail(msg: string): never {
  console.error(msg);
  process.exit(1);
}

async function main() {
  const [phoneArg, planArg, daysArg] = process.argv.slice(2);
  if (!phoneArg || !planArg || !daysArg) {
    fail("Usage: pnpm grant-plan <phone> <SELLER|IMPORTER> <days>");
  }
  const phone = normalizeGhanaPhone(phoneArg);
  if (!phone) fail(`Invalid Ghana phone number: ${phoneArg}`);
  if (planArg !== "SELLER" && planArg !== "IMPORTER") fail(`Invalid plan "${planArg}": use SELLER or IMPORTER`);
  const days = Number(daysArg);
  if (!Number.isFinite(days) || days <= 0) fail(`Invalid days "${daysArg}": must be a positive number`);

  const user = await prisma.user.findUnique({ where: { phone } });
  if (!user) fail(`No user with phone ${phone}`);

  const now = new Date();
  const endsAt = new Date(now.getTime() + days * 86_400_000);
  const grant = await grantPlan(user.id, planArg, "COMPLIMENTARY", now, endsAt);
  console.log(`Granted ${grant.plan} to ${phone} until ${grant.endsAt.toISOString()}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
