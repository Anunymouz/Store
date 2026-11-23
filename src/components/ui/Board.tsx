import Link from "next/link";

/**
 * The request "signboard": teal card, white-framed. Deliberately takes no buyer or phone fields;
 * a request's public face is kind, place, title, budget, offer count and status only.
 * With `href` it is a tile (home rail, seller feed, my requests). Without it, it is the hero of the
 * request's own page: bigger lettering and the title as the page's h1.
 */
export function Board({
  kind,
  where,
  title,
  budget,
  offers,
  href,
  status,
}: {
  kind: string;
  where: string;
  title: string;
  budget: string | null;
  offers: number;
  href?: string;
  /** A short state word ("Closed", "Expired") shown in the corner; omit for open requests. */
  status?: string;
}) {
  const hero = !href;
  const frame = (
    <div className={`flex flex-col rounded-[10px] border-[1.5px] border-white/40 ${hero ? "gap-2.5 px-5 py-5 md:gap-3 md:px-8 md:py-7" : "gap-1.5 px-4 py-3.5"}`}>
      <span className={`flex items-start justify-between gap-3 font-bold text-board-kind ${hero ? "text-sm md:text-[15px]" : "text-xs"}`}>
        <span className="min-w-0">
          {kind} · {where}
        </span>
        {status ? (
          <span className="shrink-0 rounded-pill bg-white px-2.5 py-0.5 text-xs font-bold text-teal-deep">{status}</span>
        ) : null}
      </span>
      {hero ? (
        <h1 className="font-display text-balance break-words text-[30px] leading-[1.08] tracking-[-0.03em] text-white md:text-[44px]">{title}</h1>
      ) : (
        <span className="font-display line-clamp-3 break-words text-[21px] leading-[1.12] tracking-[-0.3px] text-white">{title}</span>
      )}
      <span className={`flex flex-wrap justify-between gap-x-4 gap-y-1 text-board-sub ${hero ? "mt-1 text-base md:text-lg" : "text-sm"}`}>
        <span>{budget ?? (hero ? "No budget given" : null)}</span>
        <span className="font-bold text-white">
          {offers} {offers === 1 ? "offer" : "offers"}
        </span>
      </span>
    </div>
  );
  return hero ? (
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
