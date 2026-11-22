import Link from "next/link";
import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { ListingTile } from "@/components/ListingTile";
import { RequestBanner } from "@/components/RequestBanner";
import { RequestTile } from "@/components/RequestTile";
import { browseHref, parseBrowseParams, type BrowseParams } from "@/lib/browse-params";
import { currentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { searchListings } from "@/lib/listings/service";
import { listRecentOpenRequests } from "@/lib/requests/service";

const chip = "flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm";

const hrefFor = (p: BrowseParams, over: Partial<{ categoryId: string; page: number }>) => browseHref("/", p, over);

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-4 lg:px-6">
      <Suspense fallback={<p className="py-8 text-muted">Loading…</p>}>
        <HomeContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function HomeContent({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  await connection();
  const params = parseBrowseParams(await searchParams);
  const [jar, hdrs, user] = [await cookies(), await headers(), await currentUser()];
  // Signed-in users are counted by account so a phone and a laptop (two aid cookies) dedupe as one person.
  const actorKey = user?.id ?? jar.get("aid")?.value ?? "anonymous";
  const [categories, { items, total }, requests] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    searchListings(params, { actorKey, userAgent: hdrs.get("user-agent") }),
    listRecentOpenRequests(6, new Date()),
  ]);

  const searching = Boolean(params.q);
  const showBanner = !searching || total <= 2;
  const totalPages = Math.max(1, Math.ceil(total / 24));

  return (
    <div className="grid gap-4 lg:grid-cols-[200px_minmax(0,1fr)_300px] lg:gap-6">
      <aside className="hidden lg:block" aria-label="Categories">
        <h2 className="mb-2 text-lg font-bold text-teal">Categories</h2>
        <ul className="flex flex-col gap-1">
          <li>
            <Link href={hrefFor({ ...params, page: 1 }, { categoryId: "" })} className="block rounded px-2 py-1.5 hover:bg-white">
              All categories
            </Link>
          </li>
          {categories.map((c) => (
            <li key={c.id}>
              <Link
                href={hrefFor({ ...params, page: 1 }, { categoryId: c.id })}
                aria-current={params.categoryId === c.id ? "true" : undefined}
                className={`block rounded px-2 py-1.5 hover:bg-white ${params.categoryId === c.id ? "bg-white font-bold" : ""}`}
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </aside>

      <section className="flex min-w-0 flex-col gap-4" aria-label="Listings">
        <nav aria-label="Category chips" className="-mx-4 flex gap-2 overflow-x-auto px-4 lg:hidden">
          <Link href={hrefFor({ ...params, page: 1 }, { categoryId: "" })} className={`${chip} ${params.categoryId ? "bg-white" : "bg-teal text-white"}`}>
            All
          </Link>
          {categories.map((c) => (
            <Link
              key={c.id}
              href={hrefFor({ ...params, page: 1 }, { categoryId: c.id })}
              className={`${chip} ${params.categoryId === c.id ? "bg-teal text-white" : "bg-white"}`}
            >
              {c.name}
            </Link>
          ))}
        </nav>

        {searching ? (
          <h1 className="text-xl font-bold text-teal">
            {total} {total === 1 ? "result" : "results"} for &ldquo;{params.q}&rdquo;
          </h1>
        ) : (
          <h1 className="text-xl font-bold text-teal">Fresh listings</h1>
        )}

        <Link href={browseHref("/listings", { ...params, page: 1 })} className="flex min-h-11 w-fit items-center font-bold text-teal underline">
          Filter by price, region or condition
        </Link>

        {showBanner ? <RequestBanner title={params.q} /> : null}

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
            {searching ? "No listings match your search yet." : "No listings yet. Be the first to sell something."}
          </p>
        )}

        {totalPages > 1 ? (
          <div className="flex items-center justify-between">
            {params.page > 1 ? (
              <Link href={hrefFor(params, { page: params.page - 1 })} className="flex min-h-11 items-center px-3 font-bold text-teal">
                Previous
              </Link>
            ) : (
              <span />
            )}
            <span className="text-sm text-muted">
              Page {params.page} of {totalPages}
            </span>
            {params.page < totalPages ? (
              <Link href={hrefFor(params, { page: params.page + 1 })} className="flex min-h-11 items-center px-3 font-bold text-teal">
                Next
              </Link>
            ) : (
              <span />
            )}
          </div>
        ) : null}
      </section>

      <aside aria-label="What buyers need" className="min-w-0">
        <h2 className="mb-2 text-lg font-bold text-teal">What buyers need</h2>
        {requests.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {requests.map((r) => (
              <li key={r.id}>
                <RequestTile request={r} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl bg-white p-3 text-sm text-muted">No open requests right now.</p>
        )}
      </aside>
    </div>
  );
}
