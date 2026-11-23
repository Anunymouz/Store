import Link from "next/link";
import { ImageIcon } from "lucide-react";
import type { ListingCard } from "@/lib/listings/service";
import { PriceTag } from "@/components/ui/PriceTag";

/** Photo-first listing card (4:3): price in the display face (21px phone, 24px from tablet up), title, place. */
export function ListingTile({ listing }: { listing: ListingCard }) {
  const place = [listing.town?.name, listing.region.name].filter(Boolean).join(", ");
  return (
    <Link
      href={`/listings/${listing.id}`}
      className="group flex min-w-0 flex-col gap-2.5 rounded-card text-ink no-underline hover:text-ink"
    >
      <div className="overflow-hidden rounded-card bg-surface transition-[transform,box-shadow] duration-200 ease-out motion-safe:group-hover:-translate-y-0.5 group-hover:shadow-[0_8px_20px_rgba(15,46,42,0.12)]">
        {listing.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={listing.photoUrl} alt="" className="aspect-[4/3] w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex aspect-[4/3] w-full items-center justify-center text-teal">
            <ImageIcon size={36} strokeWidth={1.5} aria-label="No photo" role="img" />
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-0.5">
        <PriceTag pesewas={listing.pricePesewas} size="phone" className="md:text-[24px]" />
        <p className="line-clamp-2 break-words text-[15px] font-medium">{listing.title}</p>
        <p className="truncate text-sm text-muted">{place}</p>
      </div>
    </Link>
  );
}
