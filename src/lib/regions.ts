import { prisma } from "@/lib/db";

export type RegionOption = { id: string; slug: string; name: string };

/** The 16 regions, alphabetical, for the search pill's "Where" and the browse filters. */
export function listRegions(): Promise<RegionOption[]> {
  return prisma.region.findMany({ orderBy: { name: "asc" }, select: { id: true, slug: true, name: true } });
}

/** Maps the `region` URL slug to the id searchListings filters on; an unknown slug means no region filter. */
export async function regionIdForSlug(slug: string | undefined): Promise<string | undefined> {
  if (!slug) return undefined;
  const r = await prisma.region.findUnique({ where: { slug }, select: { id: true } });
  return r?.id;
}
