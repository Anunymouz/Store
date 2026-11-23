import Link from "next/link";
import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { ListingTile } from "@/components/ListingTile";
import { browseHref, parseBrowseParams } from "@/lib/browse-params";
import { currentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { PAGE_SIZE, searchListings } from "@/lib/listings/service";
import { listRegions, regionIdForSlug } from "@/lib/regions";
import { FilterForm } from "./filter-form";
import { FilterSheet } from "./filter-sheet";

export default function ListingsPage({ searchParams }: PageProps<"/listings">) {
  return (
    <main data-browse className="mx-auto w-full max-w-7xl px-4 py-4 lg:px-6">
      <Suspense fallback={<p className="py-8 text-muted">Loading…</p>}>
        <Listings searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Listings({ searchParams }: { searchParams: PageProps<"/listings">["searchParams"] }) {
  await connection();
  const params = parseBrowseParams(await searchParams);
  const [jar, hdrs, user] = [await cookies(), await headers(), await currentUser()];
  // Signed-in users are counted by account so a phone and a laptop (two aid cookies) dedupe as one person.
  const actorKey = user?.id ?? jar.get("aid")?.value ?? "anonymous";
  const regionId = await regionIdForSlug(params.region);
  const [categories, regions, { items, total }] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    listRegions(),
    searchListings({ ...params, regionId }, { actorKey, userAgent: hdrs.get("user-agent") }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const activeCount = [params.categoryId, params.region, params.condition, params.minPricePesewas, params.maxPricePesewas].filter(
    (v) => v !== undefined,
  ).length;

  return (
    <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-6">
      <aside className="hidden lg:block" aria-label="Filters">
        <h2 className="mb-2 text-lg font-bold text-teal">Filters</h2>
        <FilterForm idPrefix="side" params={params} categories={categories} regions={regions} />
      </aside>

      <section className="flex min-w-0 flex-col gap-4" aria-label="Listings">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-bold text-teal">
            {params.q ? (
              <>
                {total} {total === 1 ? "result" : "results"} for &ldquo;{params.q}&rdquo;
              </>
            ) : (
              "Browse listings"
            )}
          </h1>
          <FilterSheet activeCount={activeCount}>
            <FilterForm idPrefix="sheet" params={params} categories={categories} regions={regions} />
          </FilterSheet>
        </div>

        {items.length > 0 ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(190px,1fr))]">
            {items.map((l) => (
              <li key={l.id} className="min-w-0">
                <ListingTile listing={l} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl bg-white p-4 text-muted">
            No listings match.{" "}
            <Link href="/requests/new" className="font-bold text-teal underline">
              Post a request
            </Link>{" "}
            and sellers will come to you.
          </p>
        )}

        {totalPages > 1 ? (
          <div className="flex items-center justify-between">
            {params.page > 1 ? (
              <Link href={browseHref("/listings", params, { page: params.page - 1 })} className="flex min-h-11 items-center px-3 font-bold text-teal">
                Previous
              </Link>
            ) : (
              <span />
            )}
            <span className="text-sm text-muted">
              Page {params.page} of {totalPages}
            </span>
            {params.page < totalPages ? (
              <Link href={browseHref("/listings", params, { page: params.page + 1 })} className="flex min-h-11 items-center px-3 font-bold text-teal">
                Next
              </Link>
            ) : (
              <span />
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}
