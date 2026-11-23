"use client";

import { SlidersHorizontal } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";

/** Phone and tablet: the filter form in a bottom sheet (laptop shows it as a sidebar instead). */
export function FilterSheet({ activeCount, children }: { activeCount: number; children: React.ReactNode }) {
  return (
    <div className="lg:hidden">
      <Sheet
        title="Filters"
        trigger={
          <>
            <SlidersHorizontal size={18} aria-hidden="true" />
            Filters{activeCount > 0 ? ` (${activeCount})` : ""}
          </>
        }
      >
        {children}
      </Sheet>
    </div>
  );
}
