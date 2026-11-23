import { Suspense } from "react";
import { gutter } from "@/components/AppShell";
import { requireSeller } from "@/lib/auth/guards";
import { prisma } from "@/lib/db";
import { ListingForm } from "./listing-form";

export default function NewListingPage() {
  return (
    <main className={`${gutter} pb-10 pt-5 lg:pb-16 lg:pt-8`}>
      <div className="mx-auto flex w-full max-w-[600px] flex-col gap-6">
        <header className="flex flex-col gap-1.5">
          <h1 className="font-display text-[30px] leading-tight tracking-[-0.03em] text-ink md:text-[38px]">Post a listing</h1>
          <p className="text-muted">Put something up for sale. Buyers near you can find it.</p>
        </header>
        <Suspense fallback={<p className="text-muted">Loading…</p>}>
          <NewListing />
        </Suspense>
      </div>
    </main>
  );
}

async function NewListing() {
  await requireSeller("/listings/new");
  const [categories, regions] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    prisma.region.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, towns: { orderBy: { name: "asc" }, select: { id: true, name: true } } },
    }),
  ]);
  return <ListingForm categories={categories} regions={regions} />;
}
