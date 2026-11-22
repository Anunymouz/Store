import { beforeEach, describe, expect, it } from "vitest";
import { addRole, completeOnboarding, setCoverage } from "@/lib/users/onboarding";
import { prisma } from "@/lib/db";
import { resetDb } from "../../helpers/db";

describe("onboarding", () => {
  let userId: string;
  beforeEach(async () => {
    await resetDb();
    userId = (await prisma.user.create({ data: { phone: "+233244123456" } })).id;
  });

  it("sets name, primary role and roles including BUYER", async () => {
    const u = await completeOnboarding(userId, { name: "  Kofi Mensah ", primaryRole: "SELLER" });
    expect(u.name).toBe("Kofi Mensah");
    expect(u.primaryRole).toBe("SELLER");
    expect([...u.roles].sort()).toEqual(["BUYER", "SELLER"]);
  });

  it("buyer primary role yields only BUYER", async () => {
    const u = await completeOnboarding(userId, { name: "Ama", primaryRole: "BUYER" });
    expect(u.roles).toEqual(["BUYER"]);
  });

  it("rejects blank or too-short/long names", async () => {
    await expect(completeOnboarding(userId, { name: "  ", primaryRole: "BUYER" })).rejects.toThrow("invalid_name");
    await expect(completeOnboarding(userId, { name: "A", primaryRole: "BUYER" })).rejects.toThrow("invalid_name");
    await expect(completeOnboarding(userId, { name: "x".repeat(61), primaryRole: "BUYER" })).rejects.toThrow("invalid_name");
  });

  it("addRole is idempotent", async () => {
    await completeOnboarding(userId, { name: "Ama", primaryRole: "BUYER" });
    await addRole(userId, "SELLER");
    const u = await addRole(userId, "SELLER");
    expect(u.roles.filter((r) => r === "SELLER")).toHaveLength(1);
  });
});

describe("setCoverage", () => {
  let userId: string;
  let cats: string[];
  let regions: string[];
  beforeEach(async () => {
    await resetDb();
    userId = (await prisma.user.create({ data: { phone: "+233244123456", roles: ["BUYER", "SELLER"] } })).id;
    cats = (await prisma.category.findMany({ take: 3 })).map((c) => c.id);
    regions = (await prisma.region.findMany({ take: 2 })).map((r) => r.id);
  });

  it("throws not_seller for a pure buyer", async () => {
    const b = await prisma.user.create({ data: { phone: "+233244000001" } });
    await expect(
      setCoverage(b.id, { categoryIds: [cats[0]], regionIds: "ALL", bulkCategoryIds: [] }),
    ).rejects.toThrow("not_seller");
  });

  it("throws when bulk categories are not in categoryIds", async () => {
    await expect(
      setCoverage(userId, { categoryIds: [cats[0]], regionIds: "ALL", bulkCategoryIds: [cats[1]] }),
    ).rejects.toThrow("bulk_not_in_categories");
  });

  it("writes category x region rows with bulk flags", async () => {
    await setCoverage(userId, { categoryIds: [cats[0], cats[1]], regionIds: regions, bulkCategoryIds: [cats[1]] });
    const rows = await prisma.sellerCoverage.findMany({ where: { userId } });
    expect(rows).toHaveLength(4);
    expect(rows.filter((r) => r.bulk).every((r) => r.categoryId === cats[1])).toBe(true);
    expect(rows.filter((r) => r.bulk)).toHaveLength(2);
  });

  it("ALL writes one null-region row per category and replaces old rows", async () => {
    await setCoverage(userId, { categoryIds: cats, regionIds: regions, bulkCategoryIds: [] });
    await setCoverage(userId, { categoryIds: [cats[0], cats[1]], regionIds: "ALL", bulkCategoryIds: [cats[0]] });
    const rows = await prisma.sellerCoverage.findMany({ where: { userId } });
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.regionId === null)).toBe(true);
    expect(rows.find((r) => r.categoryId === cats[0])?.bulk).toBe(true);
  });

  it("allows importers", async () => {
    const i = await prisma.user.create({ data: { phone: "+233244000002", roles: ["BUYER", "IMPORTER"] } });
    await setCoverage(i.id, { categoryIds: [cats[0]], regionIds: "ALL", bulkCategoryIds: [cats[0]] });
    expect(await prisma.sellerCoverage.count({ where: { userId: i.id } })).toBe(1);
  });
});
