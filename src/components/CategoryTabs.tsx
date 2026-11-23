"use client";

import { useSearchParams } from "next/navigation";
import {
  Baby, BrickWall, Briefcase, Car, Dumbbell, LayoutGrid, Laptop, Package, Refrigerator, Shirt, Smartphone, Sofa,
  Sparkles, Sun, Tag, Tv, Wheat, type LucideIcon,
} from "lucide-react";
import { Tabs, type TabItem } from "@/components/ui/Tabs";

export type CategoryChoice = { id: string; slug: string; name: string };

/** Icon and short tab label per seeded category slug; unknown slugs get a tag and their full name. */
const BY_SLUG: Record<string, { icon: LucideIcon; label: string }> = {
  vehicles: { icon: Car, label: "Vehicles" },
  "phones-tablets": { icon: Smartphone, label: "Phones" },
  electronics: { icon: Tv, label: "Electronics" },
  "computers-laptops": { icon: Laptop, label: "Computers" },
  "home-appliances": { icon: Refrigerator, label: "Appliances" },
  furniture: { icon: Sofa, label: "Furniture" },
  fashion: { icon: Shirt, label: "Fashion" },
  "health-beauty": { icon: Sparkles, label: "Beauty" },
  "building-materials": { icon: BrickWall, label: "Building" },
  "agriculture-food": { icon: Wheat, label: "Farm & food" },
  "babies-kids": { icon: Baby, label: "Kids" },
  "sports-outdoors": { icon: Dumbbell, label: "Sports" },
  "office-commercial": { icon: Briefcase, label: "Office" },
  "solar-power": { icon: Sun, label: "Solar" },
  other: { icon: Package, label: "Other" },
};

const icon = (I: LucideIcon) => <I size={24} strokeWidth={1.7} aria-hidden="true" />;

/**
 * Icon category tabs under the search pill; each tab keeps the current search. Rendered on every page but
 * shown only on the browse pages (their <main data-browse>, see globals.css), so server and client always
 * render the same markup whatever the path (no hydration mismatch) and soft navigation needs no state.
 */
export function CategoryTabs({ categories }: { categories: CategoryChoice[] }) {
  const sp = useSearchParams();

  const hrefFor = (categoryId: string) => {
    const next = new URLSearchParams(sp);
    // Page number and the auth card's params never carry over to another category.
    for (const k of ["page", "auth", "next", "error", "notice"]) next.delete(k);
    if (categoryId) next.set("category", categoryId);
    else next.delete("category");
    // Query-only hrefs resolve against the browse page showing the tabs, so no pathname is needed.
    return `?${next.toString()}`;
  };

  const activeParam = sp.get("category") ?? "";
  const active = categories.some((c) => c.id === activeParam) ? activeParam : "all";
  const items: TabItem[] = [
    { id: "all", label: "All", href: hrefFor(""), icon: icon(LayoutGrid) },
    ...categories.map((c) => {
      const m = BY_SLUG[c.slug];
      return { id: c.id, label: m?.label ?? c.name, href: hrefFor(c.id), icon: icon(m?.icon ?? Tag) };
    }),
  ];

  return (
    <div className="category-tabs border-b border-line">
      <Tabs
        label="Categories"
        items={items}
        active={active}
        className="mx-auto max-w-[1440px] justify-start-safe gap-2 px-4 [scrollbar-width:none] md:px-8 lg:justify-center-safe lg:gap-1 lg:px-20 [&::-webkit-scrollbar]:hidden"
      />
    </div>
  );
}
