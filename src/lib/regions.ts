import { prisma } from "@/lib/db";

export type RegionOption = { id: string; slug: string; name: string };

/** The 16 regions, alphabetical, for the search pill's "Where" and the browse filters. */
export function listRegions(): Promise<RegionOption[]> {
  return prisma.region.findMany({ orderBy: { name: "asc" }, select: { id: true, slug: true, name: true } });
}
