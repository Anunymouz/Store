"use server";

import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { requireUser } from "@/lib/auth/guards";
import { completeOnboarding, setCoverage } from "@/lib/users/onboarding";

const ROLES: Role[] = ["BUYER", "SELLER", "IMPORTER"];
const strs = (formData: FormData, key: string) =>
  formData.getAll(key).filter((v): v is string => typeof v === "string");

export async function saveProfile(formData: FormData): Promise<void> {
  const user = await requireUser("/onboarding");
  const role = formData.get("role");
  const primaryRole = ROLES.find((r) => r === role);
  if (!primaryRole) redirect("/onboarding?error=role");
  try {
    await completeOnboarding(user.id, { name: String(formData.get("name") ?? ""), primaryRole });
  } catch (e) {
    if (e instanceof Error && e.message === "invalid_name") redirect("/onboarding?error=invalid_name");
    throw e;
  }
  redirect(primaryRole === "BUYER" ? "/" : "/onboarding");
}

export async function saveCoverage(formData: FormData): Promise<void> {
  const user = await requireUser("/onboarding");
  const isImporter = user.primaryRole === "IMPORTER";
  const categoryIds = strs(formData, "category");
  if (categoryIds.length === 0) redirect("/onboarding?error=no_category");

  const allRegions = isImporter || formData.get("allRegions") === "on";
  const regionIds = strs(formData, "region");
  if (!allRegions && regionIds.length === 0) redirect("/onboarding?error=no_region");

  const bulkCategoryIds = isImporter ? categoryIds : strs(formData, "bulk").filter((id) => categoryIds.includes(id));
  await setCoverage(user.id, { categoryIds, regionIds: allRegions ? "ALL" : regionIds, bulkCategoryIds });
  redirect("/seller/feed");
}
