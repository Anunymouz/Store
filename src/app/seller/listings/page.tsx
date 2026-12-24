import Link from "next/link";
import { lookup } from "@/lib/lookup";
import { connection } from "next/server";
import { Suspense } from "react";
import { ImageIcon } from "lucide-react";
import { gutter } from "@/components/AppShell";
import { SellerNav } from "@/components/SellerNav";
import { Button, buttonClass } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { PriceTag } from "@/components/ui/PriceTag";
import { setListingStatusAction } from "@/app/listings/actions";
import { requireSeller } from "@/lib/auth/guards";
import { prisma } from "@/lib/db";
import { LocalImageStore } from "@/lib/images/local";

const ERRORS: Record<string, string> = {
  forbidden: "That isn't your listing.",
  not_found: "That listing no longer exists.",
  invalid_state: "That listing has been removed.",
  invalid: "Something was wrong with that. Please try again.",
};

const action = buttonClass("outline", "md", "px-4 text-sm no-underline");

export default function MyListingsPage({ searchParams }: PageProps<"/seller/listings">) {
  return (
    <main className={`${gutter} flex flex-col gap-6 pb-12 pt-3 lg:pt-5`}>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <MyListings searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function StatusButton({ id, status, label, variant }: { id: string; status: string; label: string; variant: "primary" | "danger" }) {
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
  const confirmId = sp.confirm;
  const listings = await prisma.listing.findMany({
    where: { sellerId: user.id, status: { not: "REMOVED" } },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: { id: true, title: true, pricePesewas: true, status: true, photos: { select: { path: true }, take: 1, orderBy: [{ createdAt: "asc" }, { id: "asc" }] } },
  });
  const store = new LocalImageStore();
  return (
    <>
      <SellerNav current="listings" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-[28px] leading-tight tracking-[-0.03em] text-ink md:text-[34px]">My listings</h1>
        <Link href="/listings/new" className={buttonClass("amber", "md", "no-underline")}>
          Post a listing
        </Link>
      </div>
      {error ? <Notice tone="alert">{error}</Notice> : sp.saved === "1" ? <Notice tone="status">Your changes are saved.</Notice> : null}
      {listings.length === 0 ? (
        <p className="rounded-card bg-surface p-5 text-muted">You haven&apos;t posted anything yet.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {listings.map((l) => {
            const sold = l.status === "SOLD";
            return (
              <li key={l.id} className="flex min-w-0 flex-col gap-3 rounded-card border border-line bg-white p-3">
                <Link href={`/listings/${l.id}`} className="flex min-w-0 items-center gap-3 text-ink no-underline">
                  <span className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-surface text-teal">
                    {l.photos[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={store.url(l.photos[0].path)} alt="" className={`size-full object-cover ${sold ? "opacity-60" : ""}`} />
                    ) : (
                      <ImageIcon size={28} strokeWidth={1.5} aria-label="No photo" role="img" />
                    )}
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <PriceTag pesewas={l.pricePesewas} size="phone" />
                    <span className="truncate font-medium">{l.title}</span>
                    <span
                      className={`w-fit rounded-pill px-2 py-0.5 text-xs font-bold ${sold ? "bg-ink text-white" : "bg-board-sub text-teal-deep"}`}
                    >
                      {sold ? "Sold" : "Live"}
                    </span>
                  </span>
                </Link>
                {confirmId === l.id ? (
                  <div className="flex flex-col gap-3 rounded-card bg-danger/5 p-3">
                    <p className="font-semibold text-ink">Remove this listing? Buyers will no longer see it, and you can&apos;t bring it back.</p>
                    <div className="flex flex-wrap gap-2">
                      <StatusButton id={l.id} status="REMOVED" label="Yes, remove it" variant="danger" />
                      <Link href="/seller/listings" scroll={false} className={action}>
                        Cancel
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {l.status === "ACTIVE" ? <StatusButton id={l.id} status="SOLD" label="Mark as sold" variant="primary" /> : null}
                    {sold ? <StatusButton id={l.id} status="ACTIVE" label="Put back on sale" variant="primary" /> : null}
                    <Link href={`/listings/${l.id}/edit`} aria-label={`Edit ${l.title}`} className={action}>
                      Edit
                    </Link>
                    <Link
                      href={`/seller/listings?confirm=${l.id}`}
                      scroll={false}
                      aria-label={`Remove ${l.title}`}
                      className={buttonClass("danger-outline", "md", "px-4 text-sm no-underline")}
                    >
                      Remove
                    </Link>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
