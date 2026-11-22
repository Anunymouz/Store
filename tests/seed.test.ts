import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";

const REGIONS = [
  "Greater Accra", "Ashanti", "Central", "Eastern", "Western", "Western North",
  "Volta", "Oti", "Northern", "Savannah", "North East", "Upper East",
  "Upper West", "Bono", "Bono East", "Ahafo",
];

describe("seed data", () => {
  it("has the 16 regions of Ghana", async () => {
    expect(await prisma.region.count()).toBe(16);
    const names = (await prisma.region.findMany()).map((r) => r.name).sort();
    expect(names).toEqual([...REGIONS].sort());
  });

  it("has the furniture category with sofa keyword", async () => {
    const c = await prisma.category.findUnique({ where: { slug: "furniture" } });
    expect(c).not.toBeNull();
    expect(c!.keywords).toContain("sofa");
  });

  it("has 15 top-level categories", async () => {
    expect(await prisma.category.count({ where: { parentId: null } })).toBe(15);
  });

  it("every region has at least one town", async () => {
    const regions = await prisma.region.findMany({ include: { towns: true } });
    for (const r of regions) expect(r.towns.length, r.name).toBeGreaterThan(0);
    const names = (n: string) =>
      regions.find((r) => r.name === n)!.towns.map((t) => t.name);
    expect(names("Greater Accra")).toContain("Accra");
    expect(names("Ashanti")).toContain("Kumasi");
  });
});
