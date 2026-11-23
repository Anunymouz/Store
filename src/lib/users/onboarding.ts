import { z } from "zod";
import type { Role, User } from "@prisma/client";
import { prisma } from "@/lib/db";

const nameSchema = z.string().trim().min(2).max(60);

export async function completeOnboarding(
  userId: string,
  input: { name: string; primaryRole: Role },
): Promise<User> {
  const parsed = nameSchema.safeParse(input.name);
  if (!parsed.success) throw new Error("invalid_name");
  const roles: Role[] = Array.from(new Set<Role>(["BUYER", input.primaryRole]));
  return prisma.user.update({
    where: { id: userId },
    data: { name: parsed.data, primaryRole: input.primaryRole, roles },
  });
}

export async function addRole(userId: string, role: Role): Promise<User> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.roles.includes(role)) return user;
  return prisma.user.update({ where: { id: userId }, data: { roles: [...user.roles, role] } });
}

export async function setCoverage(
  userId: string,
  input: { categoryIds: string[]; regionIds: string[] | "ALL"; bulkCategoryIds: string[] },
): Promise<void> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.roles.includes("SELLER") && !user.roles.includes("IMPORTER")) throw new Error("not_seller");

  const categoryIds = Array.from(new Set(input.categoryIds));
  const bulk = new Set(input.bulkCategoryIds);
  if (!input.bulkCategoryIds.every((id) => categoryIds.includes(id))) throw new Error("bulk_not_in_categories");

  const regionIds: (string | null)[] = input.regionIds === "ALL" ? [null] : Array.from(new Set(input.regionIds));
  const data = categoryIds.flatMap((categoryId) =>
    regionIds.map((regionId) => ({ userId, categoryId, regionId, bulk: bulk.has(categoryId) })),
  );

  await prisma.$transaction([
    prisma.sellerCoverage.deleteMany({ where: { userId } }),
    prisma.sellerCoverage.createMany({ data }),
  ]);
}

/**
 * The role step: sets the primary role (and roles = BUYER plus the choice) only if none is set yet, in one
 * statement. Returns false when the user already had a primary role.
 */
export async function choosePrimaryRole(userId: string, role: Role): Promise<boolean> {
  const roles = Array.from(new Set<Role>(["BUYER", role]));
  const { count } = await prisma.user.updateMany({ where: { id: userId, primaryRole: null }, data: { primaryRole: role, roles } });
  return count > 0;
}
