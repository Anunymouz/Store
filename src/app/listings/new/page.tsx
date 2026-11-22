import { Suspense } from "react";
import { requireSeller } from "@/lib/auth/guards";
import { prisma } from "@/lib/db";
import { ListingForm } from "./listing-form";

export default function NewListingPage() {
  return (
    <main className="mx-auto w-full max-w-lg px-4 py-6">
      <h1 className="mb-4 text-2xl font-bold text-teal">Post a listing</h1>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <NewListing />
      </Suspense>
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
