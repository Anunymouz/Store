import { prisma } from "@/lib/db";

/** The categories, regions and towns the listing form offers. */
export async function listingFormOptions() {
  const [categories, regions] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    prisma.region.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, towns: { orderBy: { name: "asc" }, select: { id: true, name: true } } },
    }),
  ]);
  return { categories, regions };
}
