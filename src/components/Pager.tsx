import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonClass } from "@/components/ui/Button";

/** Previous / Page n of m / Next under a listing grid. Renders nothing for a single page. */
export function Pager({ page, totalPages, hrefFor }: { page: number; totalPages: number; hrefFor: (page: number) => string }) {
  if (totalPages <= 1) return null;
  const link = buttonClass("outline", "md", "no-underline");
  return (
    <nav aria-label="Pages" className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className={`${link} justify-self-start`}>
          <ChevronLeft size={18} aria-hidden="true" />
          Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="tabular text-center text-sm text-muted">
        Page {page} of {totalPages}
      </span>
      {page < totalPages ? (
        <Link href={hrefFor(page + 1)} className={`${link} justify-self-end`}>
          Next
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
