import { Suspense } from "react";
import { lookup } from "@/lib/lookup";
import { COVERAGE_ERRORS, CoverageForm } from "@/components/CoverageForm";
import { SellerNav } from "@/components/SellerNav";
import { saveCoverage } from "@/app/onboarding/actions";
import { requireSeller } from "@/lib/auth/guards";
import { prisma } from "@/lib/db";

export default function CoveragePage({ searchParams }: PageProps<"/seller/coverage">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-6">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Coverage searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Coverage({ searchParams }: { searchParams: PageProps<"/seller/coverage">["searchParams"] }) {
  const user = await requireSeller("/seller/coverage");
  const sp = await searchParams;
  const error = lookup(COVERAGE_ERRORS, sp.error);
  const [categories, regions, rows] = await Promise.all([
    prisma.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.region.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.sellerCoverage.findMany({ where: { userId: user.id }, select: { categoryId: true, regionId: true, bulk: true } }),
  ]);
  const importer = user.roles.includes("IMPORTER");
  return (
    <>
      <SellerNav current="coverage" />
      <h1 className="text-2xl font-bold text-teal">What I {importer ? "import" : "sell"}</h1>
      <p className="text-muted">Buyer requests that match these categories and regions show up in your feed.</p>
      <CoverageForm
        action={saveCoverage}
        errorPath="/seller/coverage"
        submitLabel="Save coverage"
        importer={importer}
        categories={categories}
        regions={regions}
        error={error}
        defaults={{
          categoryIds: [...new Set(rows.map((r) => r.categoryId))],
          bulkCategoryIds: [...new Set(rows.filter((r) => r.bulk).map((r) => r.categoryId))],
          regionIds: [...new Set(rows.flatMap((r) => (r.regionId ? [r.regionId] : [])))],
          allRegions: rows.some((r) => r.regionId === null),
        }}
      />
    </>
  );
}
