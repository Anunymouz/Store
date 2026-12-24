import Link from "next/link";
import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { gutter } from "@/components/AppShell";
import { AskBoard } from "@/components/AskBoard";
import { BrowseTabs } from "@/components/BrowseTabs";
import { ListingTile } from "@/components/ListingTile";
import { Pager } from "@/components/Pager";
import { browseHref, parseBrowseParams } from "@/lib/browse-params";
import { viewer } from "@/lib/auth/viewer";
import { prisma } from "@/lib/db";
import { PAGE_SIZE, searchListings } from "@/lib/listings/service";
import { newRequestHref } from "@/lib/requests/links";
import { listRegions } from "@/lib/regions";
import { FilterForm } from "./filter-form";
import { FilterSheet } from "./filter-sheet";

export default function ListingsPage({ searchParams }: PageProps<"/listings">) {
  return (
    <main>
      <BrowseTabs />
      <div className={`${gutter} pb-12 pt-5 lg:pt-6`}>
        <Suspense fallback={<p className="py-8 text-muted">Loading listings…</p>}>
          <Listings searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function Listings({ searchParams }: { searchParams: PageProps<"/listings">["searchParams"] }) {
  await connection();
  const params = parseBrowseParams(await searchParams);
  const [jar, hdrs, user] = [await cookies(), await headers(), await viewer()];
  // Signed-in users are counted by account so a phone and a laptop (two aid cookies) dedupe as one person.
  const actorKey = user?.id ?? jar.get("aid")?.value ?? "anonymous";
  const regions = await listRegions();
  const region = regions.find((r) => r.slug === params.region);
  const [categories, { items, total }] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    searchListings({ ...params, regionId: region?.id }, { actorKey, userAgent: hdrs.get("user-agent") }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const activeCount = [params.categoryId, params.region, params.condition, params.minPricePesewas, params.maxPricePesewas].filter(
    (v) => v !== undefined,
  ).length;
  const empty = Boolean(params.q) && total === 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
      <aside className="hidden self-start rounded-card bg-surface p-5 lg:block" aria-labelledby="filters-title">
        <h2 id="filters-title" className="font-display mb-4 text-xl text-ink">
          Filters
        </h2>
        <FilterForm idPrefix="side" params={params} categories={categories} regions={regions} />
      </aside>

      <section className="flex min-w-0 flex-col gap-[18px]" aria-label="Items for sale">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {empty ? null : (
            <h1 className="font-display text-[26px] leading-tight tracking-[-0.6px] text-ink md:text-[30px]">
              {params.q ? (
                <>
                  {total} {total === 1 ? "result" : "results"} for &ldquo;{params.q}&rdquo;
                </>
              ) : (
                "Browse listings"
              )}
            </h1>
          )}
          <FilterSheet activeCount={activeCount}>
            <FilterForm idPrefix="sheet" params={params} categories={categories} regions={regions} />
          </FilterSheet>
        </div>

        {empty && params.q ? (
          <AskBoard
            key={browseHref("/listings", params)}
            query={params.q}
            region={region}
            budget={params.maxPricePesewas === undefined ? "" : String(params.maxPricePesewas / 100)}
            widerHref={activeCount > 0 ? browseHref("/listings", { q: params.q, page: 1 }) : undefined}
          />
        ) : items.length > 0 ? (
          <ul className="grid grid-cols-2 gap-x-3.5 gap-y-6 md:grid-cols-3 md:gap-x-5 xl:grid-cols-4">
            {items.map((l) => (
              <li key={l.id} className="min-w-0">
                <ListingTile listing={l} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-card bg-surface p-5 text-muted">
            No listings match.{" "}
            <Link href={newRequestHref({ title: params.q })} className="font-semibold">
              Post a request
            </Link>{" "}
            and sellers will come to you.
          </p>
        )}

        <Pager page={params.page} totalPages={totalPages} hrefFor={(page) => browseHref("/listings", params, { page })} />
      </section>
    </div>
  );
}
