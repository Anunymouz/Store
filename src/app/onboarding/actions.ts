"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/guards";
import { setCoverage } from "@/lib/users/onboarding";

const strs = (formData: FormData, key: string) =>
  formData.getAll(key).filter((v): v is string => typeof v === "string");

export async function saveCoverage(formData: FormData): Promise<void> {
  // Shared by onboarding and /seller/coverage: validation errors go back to whichever page posted.
  const back = formData.get("errorPath") === "/seller/coverage" ? "/seller/coverage" : "/onboarding";
  const user = await requireUser(back);
  if (!user.roles.includes("SELLER") && !user.roles.includes("IMPORTER")) redirect("/");
  const isImporter = user.roles.includes("IMPORTER");
  const categoryIds = strs(formData, "category");
  if (categoryIds.length === 0) redirect(`${back}?error=no_category`);

  const allRegions = isImporter || formData.get("allRegions") === "on";
  const regionIds = strs(formData, "region");
  if (!allRegions && regionIds.length === 0) redirect(`${back}?error=no_region`);

  const [catCount, regCount] = await Promise.all([
    prisma.category.count({ where: { id: { in: categoryIds } } }),
    allRegions ? Promise.resolve(0) : prisma.region.count({ where: { id: { in: regionIds } } }),
  ]);
  if (catCount !== new Set(categoryIds).size) redirect(`${back}?error=unknown_category`);
  if (!allRegions && regCount !== new Set(regionIds).size) redirect(`${back}?error=unknown_region`);

  const bulkCategoryIds = isImporter ? categoryIds : strs(formData, "bulk").filter((id) => categoryIds.includes(id));
  await setCoverage(user.id, { categoryIds, regionIds: allRegions ? "ALL" : regionIds, bulkCategoryIds });
  redirect("/seller/feed");
}
