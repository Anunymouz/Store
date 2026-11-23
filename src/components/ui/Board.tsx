import Link from "next/link";

/**
 * The request "signboard": teal card, white-framed. Deliberately takes no buyer or phone fields;
 * a request's public face is kind, place, title, budget and offer count only.
 */
export function Board({
  kind,
  where,
  title,
  budget,
  offers,
  href,
}: {
  kind: string;
  where: string;
  title: string;
  budget: string | null;
  offers: number;
  href: string;
}) {
  return (
    <Link href={href} className="on-dark block min-w-0 rounded-card bg-teal p-1.5 no-underline hover:bg-teal-deep">
      <div className="flex flex-col gap-1.5 rounded-[10px] border-[1.5px] border-white/40 px-4 py-3.5">
        <span className="text-xs font-bold text-board-kind">
          {kind} · {where}
        </span>
        <span className="font-display line-clamp-3 text-[21px] leading-[1.12] tracking-[-0.3px] text-white">{title}</span>
        <span className="flex justify-between gap-2 text-sm text-board-sub">
          <span>{budget}</span>
          <span className="font-bold text-white">
            {offers} {offers === 1 ? "offer" : "offers"}
          </span>
        </span>
      </div>
    </Link>
  );
}
