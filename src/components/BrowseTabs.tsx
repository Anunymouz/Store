import { Suspense } from "react";
import { connection } from "next/server";
import { CategoryTabs } from "@/components/CategoryTabs";
import { prisma } from "@/lib/db";

/** The icon category row of the browse pages (home and /listings). Its footprint is held while it loads. */
export function BrowseTabs() {
  return (
    <Suspense fallback={<div aria-hidden="true" className="h-[75px] border-b border-line" />}>
      <Tabs />
    </Suspense>
  );
}

async function Tabs() {
  await connection();
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, slug: true, name: true },
  });
  return <CategoryTabs categories={categories} />;
}
