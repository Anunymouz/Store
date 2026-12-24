import Link from "next/link";
import { ImageIcon, MapPin, MessageCircle } from "lucide-react";
import { lookup } from "@/lib/lookup";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { gutter } from "@/components/AppShell";
import { Button, buttonClass } from "@/components/ui/Button";
import { PriceTag } from "@/components/ui/PriceTag";
import { viewer } from "@/lib/auth/viewer";
import { CONDITION_LABEL } from "@/lib/requests/format";
import { getListing } from "@/lib/listings/service";
import { chatAboutListingAction } from "../actions";

const ERRORS: Record<string, string> = {
  forbidden: "You can't start a chat about your own listing.",
  not_found: "That listing is no longer available.",
};

export default function ListingPage({ params, searchParams }: PageProps<"/listings/[id]">) {
  return (
    <main className={`${gutter} pb-12 pt-5 lg:pt-8`}>
      <Suspense fallback={<p className="py-8 text-muted">Loading listing…</p>}>
        <ListingContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ListingContent({
  params,
  searchParams,
}: {
  params: PageProps<"/listings/[id]">["params"];
  searchParams: PageProps<"/listings/[id]">["searchParams"];
}) {
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  const [jar, hdrs, user] = [await cookies(), await headers(), await viewer()];
  const listing = await getListing(
    id,
    { actorKey: user?.id ?? jar.get("aid")?.value ?? "anonymous", userAgent: hdrs.get("user-agent") },
    user?.id,
  );
  if (!listing) notFound();

  const sold = listing.status === "SOLD";
  const isOwner = user?.id === listing.seller.id;
  const place = [listing.town?.name, listing.region.name].filter(Boolean).join(", ");
  const sellerName = listing.seller.name ?? "Seller";
  const error = lookup(ERRORS, sp.error);
  const facts: [string, string][] = [
    ["Condition", CONDITION_LABEL[listing.condition]],
    ["Category", listing.category.name],
  ];

  return (
    <article className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12">
      <Gallery title={listing.title} photos={listing.photos} sold={sold} />

      <div className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-6 lg:self-start">
        {error ? (
          <p role="alert" className="rounded-card bg-amber-tint p-4 font-semibold">
            {error}
          </p>
        ) : null}
        <header className="flex flex-col gap-2">
          {sold ? <span className="w-fit rounded-pill bg-ink px-3 py-1 text-sm font-bold text-white">Sold</span> : null}
          <h1 className="font-display text-balance break-words text-[26px] leading-[1.1] tracking-[-0.6px] text-ink md:text-[32px]">
            {listing.title}
          </h1>
          <PriceTag pesewas={listing.pricePesewas} size="page" />
          <p className="flex items-center gap-1.5 text-[15px] text-muted">
            <MapPin size={16} aria-hidden="true" />
            {place}
          </p>
        </header>

        <section aria-label="Seller" className="flex items-center gap-3 rounded-card border border-line p-4">
          <span
            aria-hidden="true"
            className="font-display flex size-11 shrink-0 items-center justify-center rounded-pill bg-teal text-lg text-white"
          >
            {sellerName.trim().charAt(0).toUpperCase() || "S"}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-sm text-muted">Sold by</span>
            <span className="truncate font-semibold">{sellerName}</span>
          </span>
        </section>

        {sold ? (
          <p className="rounded-card bg-surface p-4">This item has been sold.</p>
        ) : isOwner ? (
          <div className="flex flex-col gap-3">
            <Link href={`/listings/${listing.id}/edit`} className={buttonClass("primary", "lg", "w-full no-underline")}>
              Edit listing
            </Link>
            <Link href="/seller/listings" className={buttonClass("outline", "lg", "w-full no-underline")}>
              Manage your listings
            </Link>
          </div>
        ) : (
          <form action={chatAboutListingAction}>
            <input type="hidden" name="listingId" value={listing.id} />
            <Button type="submit" size="lg" className="w-full">
              <MessageCircle size={20} aria-hidden="true" />
              Chat with seller
            </Button>
          </form>
        )}

        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 border-t border-line pt-5">
          {facts.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted">{k}</dt>
              <dd className="break-words font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        {listing.description ? (
          <section aria-labelledby="about-title" className="flex flex-col gap-2">
            <h2 id="about-title" className="font-display text-lg text-ink">
              About this item
            </h2>
            <p className="max-w-[70ch] whitespace-pre-line break-words">{listing.description}</p>
          </section>
        ) : null}
      </div>
    </article>
  );
}

/**
 * Photos, largest first. Phone: a swipeable row (scroll snap). Laptop: the first photo large, the rest in a
 * row of three beneath it. No photos: a quiet placeholder of the same shape.
 */
function Gallery({ title, photos, sold }: { title: string; photos: { id: string; url: string }[]; sold: boolean }) {
  const dim = sold ? "opacity-70 grayscale-[40%]" : "";
  if (photos.length === 0) {
    return (
      <div className="flex aspect-[4/3] w-full items-center justify-center rounded-card bg-surface text-teal">
        <ImageIcon size={56} strokeWidth={1.3} aria-label="No photo" role="img" />
      </div>
    );
  }
  const many = photos.length > 1;
  return (
    <ul
      aria-label="Photos"
      className={`flex min-w-0 snap-x snap-mandatory gap-2.5 overflow-x-auto [scrollbar-width:thin] lg:grid lg:grid-cols-3 lg:gap-3 lg:overflow-visible ${dim}`}
    >
      {photos.map((p, i) => (
        <li key={p.id} className={`shrink-0 snap-start ${many ? "w-[86%]" : "w-full"} lg:w-auto ${i === 0 ? "lg:col-span-3" : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={p.url}
            alt={many ? `${title}, photo ${i + 1} of ${photos.length}` : title}
            className="aspect-[4/3] w-full rounded-card bg-surface object-cover"
            loading={i === 0 ? "eager" : "lazy"}
          />
        </li>
      ))}
    </ul>
  );
}
