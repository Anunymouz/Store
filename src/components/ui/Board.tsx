import Link from "next/link";

/**
 * The request "signboard": teal card, white-framed. Deliberately takes no buyer or phone fields;
 * a request's public face is kind, place, title, budget, offer count and status only.
 * With `href` it is a tile (home rail, seller feed, my requests). Without it, it is the hero of the
 * request's own page: bigger lettering and the title as the page's h1. `size="preview"` is a sign that is not up
 * yet (the request form, home's example, a search with no results): no link and no heading.
 */
export function Board({
  kind,
  where,
  title,
  budget,
  offers = 0,
  note,
  href,
  status,
  size = href ? "tile" : "hero",
}: {
  kind: string;
  where?: string;
  title: string;
  budget: string | null;
  offers?: number;
  /** Replaces the offer count, for signs that have none yet. */
  note?: string;
  href?: string;
  /** A short state word ("Closed", "Expired") shown in the corner; omit for open requests. */
  status?: string;
  size?: "hero" | "tile" | "preview";
}) {
  const hero = size === "hero";
  const preview = size === "preview";
  const frame = (
    <div className={`flex flex-col rounded-[10px] border-[1.5px] border-white/40 ${hero ? "gap-2.5 px-5 py-5 md:gap-3 md:px-8 md:py-7" : "gap-1.5 px-4 py-3.5"}`}>
      <span className={`flex items-start justify-between gap-3 font-bold text-board-kind ${hero ? "text-sm md:text-[15px]" : "text-xs"}`}>
        <span className="min-w-0">
          {[kind, where].filter(Boolean).join(" · ")}
        </span>
        {status ? (
          <span className="shrink-0 rounded-pill bg-white px-2.5 py-0.5 text-xs font-bold text-teal-deep">{status}</span>
        ) : null}
      </span>
      {hero ? (
        <h1 className="font-display text-balance break-words text-[30px] leading-[1.08] tracking-[-0.03em] text-white md:text-[44px]">{title}</h1>
      ) : (
        <span
          className={`font-display line-clamp-3 break-words text-white ${preview ? "text-[27px] leading-[1.08] tracking-[-0.025em] md:text-[32px]" : "text-[21px] leading-[1.12] tracking-[-0.3px]"}`}
        >
          {title}
        </span>
      )}
      <span className={`flex flex-wrap justify-between gap-x-4 gap-y-1 text-board-sub ${hero ? "mt-1 text-base md:text-lg" : "text-sm"}`}>
        <span>{budget ?? (hero ? "No budget given" : null)}</span>
        {preview && !note ? null : <span className="font-bold text-white">{note ?? `${offers} ${offers === 1 ? "offer" : "offers"}`}</span>}
      </span>
    </div>
  );
  return !href || preview ? (
    <div data-board className="on-dark min-w-0 rounded-card bg-teal p-1.5">
      {frame}
    </div>
  ) : (
    <Link
      href={href}
      data-board
      className="on-dark block min-w-0 rounded-card bg-teal p-1.5 no-underline transition-[background-color,transform,box-shadow] duration-200 ease-out hover:bg-teal-deep hover:shadow-[0_8px_20px_rgba(15,46,42,0.16)] motion-safe:hover:-translate-y-0.5"
    >
      {frame}
    </Link>
  );
}
