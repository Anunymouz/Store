import { ClipboardList, Package, Tags } from "lucide-react";
import { Tabs } from "@/components/ui/Tabs";

const ICON = { size: 20, strokeWidth: 1.9, "aria-hidden": true } as const;

/** Sub-navigation shared by the seller pages: the Signboard tab row with an underline on the current page. */
export function SellerNav({ current }: { current: "feed" | "listings" | "coverage" }) {
  return (
    <Tabs
      label="Seller"
      active={current}
      className="-mx-4 border-b border-line px-4 md:mx-0 md:px-0"
      items={[
        { id: "feed", href: "/seller/feed", label: "Buyer requests", icon: <ClipboardList {...ICON} /> },
        { id: "listings", href: "/seller/listings", label: "My listings", icon: <Package {...ICON} /> },
        { id: "coverage", href: "/seller/coverage", label: "What I sell", icon: <Tags {...ICON} /> },
      ]}
    />
  );
}
