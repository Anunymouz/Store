import type { Metadata } from "next";
import { formatBudget } from "@/lib/requests/format";
import type { PublicRequestView } from "@/lib/requests/service";

/** Social preview (WhatsApp, etc.) built only from the public view: no buyer identity. */
export function buildRequestMetadata(r: PublicRequestView): Metadata {
  const place = [r.town?.name, r.region.name].filter(Boolean).join(", ");
  const budget = formatBudget(r);
  const description = [budget ? `Budget: ${budget}` : null, `Wanted in ${place}`, `${r.offerCount} ${r.offerCount === 1 ? "offer" : "offers"} so far`]
    .filter(Boolean)
    .join(" · ");
  const title = `${r.title} | Needam`;
  const images = r.photos[0] ? [{ url: r.photos[0].url }] : undefined;
  return {
    title,
    description,
    openGraph: { title, description, type: "website", siteName: "Needam", images },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, images: images?.map((i) => i.url) },
  };
}
