import Link from "next/link";

const link = "flex min-h-11 items-center rounded-full px-4 text-sm";

/** Sub-navigation shared by the seller pages. */
export function SellerNav({ current }: { current: "feed" | "listings" | "coverage" }) {
  const items = [
    ["feed", "/seller/feed", "Buyer requests"],
    ["listings", "/seller/listings", "My listings"],
    ["coverage", "/seller/coverage", "What I sell"],
  ] as const;
  return (
    <nav aria-label="Seller" className="-mx-4 flex gap-2 overflow-x-auto px-4">
      {items.map(([key, href, label]) => (
        <Link
          key={key}
          href={href}
          aria-current={current === key ? "page" : undefined}
          className={`${link} shrink-0 ${current === key ? "bg-teal text-white" : "bg-white"}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
