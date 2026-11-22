import Link from "next/link";
import { lookup } from "@/lib/lookup";
import { connection } from "next/server";
import { Suspense } from "react";
import { Button } from "@/components/Button";
import { SellerNav } from "@/components/SellerNav";
import { setListingStatusAction } from "@/app/listings/actions";
import { requireSeller } from "@/lib/auth/guards";
import { prisma } from "@/lib/db";
import { formatPesewas } from "@/lib/money";

const ERRORS: Record<string, string> = {
  forbidden: "That isn't your listing.",
  not_found: "That listing no longer exists.",
  invalid_state: "That listing has been removed.",
  invalid: "Something was wrong with that. Please try again.",
};

export default function MyListingsPage({ searchParams }: PageProps<"/seller/listings">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <MyListings searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function StatusButton({ id, status, label, variant }: { id: string; status: string; label: string; variant: "primary" | "ghost" }) {
  return (
    <form action={setListingStatusAction}>
      <input type="hidden" name="listingId" value={id} />
      <input type="hidden" name="status" value={status} />
      <Button type="submit" variant={variant} className="px-4 text-sm">
        {label}
      </Button>
    </form>
  );
}

async function MyListings({ searchParams }: { searchParams: PageProps<"/seller/listings">["searchParams"] }) {
  await connection();
  const user = await requireSeller("/seller/listings");
  const sp = await searchParams;
  const error = lookup(ERRORS, sp.error);
  const listings = await prisma.listing.findMany({
    where: { sellerId: user.id, status: { not: "REMOVED" } },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: { id: true, title: true, pricePesewas: true, status: true, photos: { select: { path: true }, take: 1, orderBy: [{ createdAt: "asc" }, { id: "asc" }] } },
  });
  return (
    <>
      <SellerNav current="listings" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-teal">My listings</h1>
        <Link href="/listings/new" className="flex min-h-11 items-center rounded-lg bg-amber px-4 font-bold text-ink">
          Post a listing
        </Link>
      </div>
      {error ? (
        <p role="alert" className="rounded-lg bg-white p-3 font-bold text-ink ring-2 ring-amber">
          {error}
        </p>
      ) : null}
      {listings.length === 0 ? (
        <p className="rounded-xl bg-white p-4 text-muted">You haven&apos;t posted anything yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {listings.map((l) => (
            <li key={l.id} className="flex min-w-0 flex-col gap-2 rounded-xl bg-white p-3 shadow-sm">
              <Link href={`/listings/${l.id}`} className="flex min-w-0 flex-col">
                <span className="truncate font-bold">{l.title}</span>
                <span className="text-sm text-muted">
                  {formatPesewas(l.pricePesewas)} · {l.status === "SOLD" ? "Sold" : "Live"}
                </span>
              </Link>
              <div className="flex flex-wrap gap-2">
                {l.status === "ACTIVE" ? <StatusButton id={l.id} status="SOLD" label="Mark as sold" variant="primary" /> : null}
                {l.status === "SOLD" ? <StatusButton id={l.id} status="ACTIVE" label="Put back on sale" variant="primary" /> : null}
                <StatusButton id={l.id} status="REMOVED" label="Remove" variant="ghost" />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
