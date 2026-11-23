import Link from "next/link";
import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { gutter } from "@/components/AppShell";
import { ListingTile } from "@/components/ListingTile";
import { Pager } from "@/components/Pager";
import { RequestBanner } from "@/components/RequestBanner";
import { RequestTile } from "@/components/RequestTile";
import { browseHref, parseBrowseParams, type BrowseParams } from "@/lib/browse-params";
import { seesBuyerDemand, viewer } from "@/lib/auth/viewer";
import { PAGE_SIZE, searchListings } from "@/lib/listings/service";
import { regionIdForSlug } from "@/lib/regions";
import { listRecentOpenRequests } from "@/lib/requests/service";

type SP = PageProps<"/">["searchParams"];

/**
 * Home (spec §3, §3.1). Everyone gets the listing grid. Signed-in sellers and importers also get the
 * "What buyers need" rail of request boards (beside a 4-column grid on laptop, under it on phone); visitors
 * and buyers get a 5-column grid with the "Can't find it?" banner above it. The grid and the rail stream in
 * separate boundaries, so the grid never waits on the role check or the requests query.
 */
export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main data-browse className={`${gutter} pb-12 pt-5 lg:pt-6`}>
      <div className="group/home grid gap-x-10 gap-y-10 xl:has-[>aside]:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Suspense fallback={null}>
            <VisitorBanner searchParams={searchParams} />
          </Suspense>
          <section aria-label="Items for sale" className="flex min-w-0 flex-col gap-[18px]">
            <Suspense fallback={<GridFallback />}>
              <Listings searchParams={searchParams} />
            </Suspense>
          </section>
        </div>
        <Suspense fallback={null}>
          <DemandRail searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

/** 2-up on phone, 3 on tablet, 4 on small laptops; 5 at 1280+ unless the sellers' rail takes the room. */
const gridCols = "grid grid-cols-2 gap-x-3.5 gap-y-6 md:grid-cols-3 md:gap-x-5 lg:grid-cols-4 xl:grid-cols-5 xl:group-has-[>aside]/home:grid-cols-4";

async function Listings({ searchParams }: { searchParams: SP }) {
  await connection();
  const params = parseBrowseParams(await searchParams);
  const [jar, hdrs, user] = [await cookies(), await headers(), await viewer()];
  // Signed-in users are counted by account so a phone and a laptop (two aid cookies) dedupe as one person.
  const actorKey = user?.id ?? jar.get("aid")?.value ?? "anonymous";
  const regionId = await regionIdForSlug(params.region);
  const { items, total } = await searchListings({ ...params, regionId }, { actorKey, userAgent: hdrs.get("user-agent") });
  const searching = Boolean(params.q);
  const hrefFor = (page: number) => browseHref("/", params, { page });

  return (
    <>
      <div className="flex items-baseline justify-between gap-4">
        <h1 id="home-title" className="font-display text-[26px] leading-tight tracking-[-0.6px] text-ink md:text-[30px]">
          {searching ? (
            <>
              {total} {total === 1 ? "result" : "results"} for &ldquo;{params.q}&rdquo;
            </>
          ) : (
            "Fresh near you"
          )}
        </h1>
        <Link href={browseHref("/listings", { ...params, page: 1 })} className="flex min-h-11 shrink-0 items-center text-[15px] font-semibold">
          {searching ? "Filter results" : "See all"}
        </Link>
      </div>

      {items.length > 0 ? (
        <ul className={gridCols}>
          {items.map((l) => (
            <li key={l.id} className="min-w-0">
              <ListingTile listing={l} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-start gap-3 rounded-card bg-surface p-5">
          <p className="text-muted">{searching ? "No listings match your search yet." : "No listings yet."}</p>
          {searching ? null : (
            <Link href="/listings/new" className="font-semibold">
              Be the first to sell something
            </Link>
          )}
        </div>
      )}

      <Pager page={params.page} totalPages={Math.max(1, Math.ceil(total / PAGE_SIZE))} hrefFor={hrefFor} />
    </>
  );
}

/** While the grid loads: the heading's footprint and eight photo-shaped blocks, so the page does not jump. */
function GridFallback() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-[18px]">
      <div className="h-11 w-48 rounded-lg bg-surface" />
      <div className={gridCols}>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="aspect-[4/3] rounded-card bg-surface" />
        ))}
      </div>
    </div>
  );
}

async function queryOf(searchParams: SP): Promise<BrowseParams["q"]> {
  return parseBrowseParams(await searchParams).q;
}

/** Visitors and buyers: the amber prompt as a banner above the grid. */
async function VisitorBanner({ searchParams }: { searchParams: SP }) {
  const user = await viewer();
  if (seesBuyerDemand(user?.roles)) return null;
  return <RequestBanner title={await queryOf(searchParams)} />;
}

/** Sellers and importers only (spec §3.1): newest open requests as boards, then the amber panel. */
async function DemandRail({ searchParams }: { searchParams: SP }) {
  const user = await viewer();
  if (!seesBuyerDemand(user?.roles)) return null;
  await connection();
  const [requests, q] = await Promise.all([listRecentOpenRequests(6, new Date()), queryOf(searchParams)]);
  return (
    <aside aria-labelledby="demand-title" className="flex min-w-0 flex-col gap-3.5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="demand-title" className="font-display text-[22px] tracking-[-0.4px] text-ink">
          What buyers need
        </h2>
        <Link href="/seller/feed" className="flex min-h-11 shrink-0 items-center text-sm font-semibold">
          More for you
        </Link>
      </div>
      {requests.length > 0 ? (
        <ul className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-1">
          {requests.map((r) => (
            <li key={r.id} className="min-w-0">
              <RequestTile request={r} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-card bg-surface p-4 text-sm text-muted">No open requests right now.</p>
      )}
      <RequestBanner title={q} variant="panel" />
    </aside>
  );
}
