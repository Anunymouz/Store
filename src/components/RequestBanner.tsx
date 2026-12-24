import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";
import { newRequestHref } from "@/lib/requests/links";

/**
 * The amber-tint "Can't find it? Say what you need." prompt (spec §3.1). `banner` follows the results
 * of a search or category (visitors and buyers); `panel` sits at the foot of the sellers' "What buyers need" rail.
 * A search query pre-fills the request title.
 */
export function RequestBanner({ title, variant = "banner" }: { title?: string; variant?: "banner" | "panel" }) {
  const href = newRequestHref({ title });
  const wide = variant === "banner";
  return (
    <section
      className={`flex flex-col gap-3 rounded-card bg-amber-tint p-[18px] ${wide ? "md:flex-row md:items-center md:justify-between md:gap-6 md:px-6 md:py-5" : ""}`}
    >
      <div className="flex flex-col gap-1">
        <p className={`font-display leading-[1.15] text-ink ${wide ? "text-[19px] md:text-[22px]" : "text-[19px]"}`}>
          Can&apos;t find it? Say what you need.
        </p>
        <p className="text-sm text-muted">Sellers near you send offers. Free.</p>
      </div>
      <Link href={href} className={buttonClass("ink", "md", "shrink-0 self-start no-underline md:self-auto")}>
        Post a request
      </Link>
    </section>
  );
}
