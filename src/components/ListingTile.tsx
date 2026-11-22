import Link from "next/link";
import type { ListingCard } from "@/lib/listings/service";
import { formatPesewas } from "@/lib/money";

export function ListingTile({ listing }: { listing: ListingCard }) {
  const place = [listing.town?.name, listing.region.name].filter(Boolean).join(", ");
  return (
    <Link href={`/listings/${listing.id}`} className="flex min-w-0 flex-col overflow-hidden rounded-xl bg-white shadow-sm">
      {listing.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={listing.photoUrl} alt="" className="aspect-square w-full object-cover" loading="lazy" />
      ) : (
        <div className="flex aspect-square w-full items-center justify-center bg-teal/10 text-sm text-muted">No photo</div>
      )}
      <div className="flex min-w-0 flex-col gap-0.5 p-2">
        <p className="truncate font-bold">{formatPesewas(listing.pricePesewas)}</p>
        <p className="line-clamp-2 text-sm">{listing.title}</p>
        <p className="truncate text-xs text-muted">{place}</p>
      </div>
    </Link>
  );
}
