import Link from "next/link";
import { ImageIcon } from "lucide-react";
import type { ListingCard } from "@/lib/listings/service";
import { PriceTag } from "@/components/ui/PriceTag";

export function ListingTile({ listing }: { listing: ListingCard }) {
  const place = [listing.town?.name, listing.region.name].filter(Boolean).join(", ");
  return (
    <Link href={`/listings/${listing.id}`} className="flex min-w-0 flex-col gap-2.5 text-ink no-underline">
      {listing.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={listing.photoUrl} alt="" className="aspect-[4/3] w-full rounded-card object-cover" loading="lazy" />
      ) : (
        <div className="flex aspect-[4/3] w-full items-center justify-center rounded-card bg-surface text-teal">
          <ImageIcon size={36} strokeWidth={1.5} aria-label="No photo" role="img" />
        </div>
      )}
      <div className="flex min-w-0 flex-col gap-0.5">
        <PriceTag pesewas={listing.pricePesewas} size="phone" className="md:text-[24px]" />
        <p className="line-clamp-2 text-[15px] font-medium">{listing.title}</p>
        <p className="truncate text-sm text-muted">{place}</p>
      </div>
    </Link>
  );
}
