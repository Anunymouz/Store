import { Share2 } from "lucide-react";
import { Board } from "@/components/ui/Board";
import { buttonClass } from "@/components/ui/Button";
import { CONDITION_LABEL, NEEDED_BY_LABEL, formatBudget } from "@/lib/requests/format";
import { whatsappShareHref } from "@/lib/requests/links";
import type { PublicRequestView } from "@/lib/requests/service";

const STATUS_LABEL = { OPEN: undefined, FULFILLED: "Fulfilled", EXPIRED: "Expired", CLOSED: "Closed" } as const;

/**
 * Public, shareable view of a request: the board as the hero, then the facts, photos and the WhatsApp share.
 * Takes only the public view, never buyer identity beyond the first name.
 */
export function RequestSummary({
  request: r,
  shareUrl,
  hideShare = false,
}: {
  request: PublicRequestView;
  shareUrl: string;
  /** The "Your sign is up" panel already offers the share. */
  hideShare?: boolean;
}) {
  const place = [r.town?.name, r.region.name].filter(Boolean).join(", ");
  const facts: [string, string][] = [
    ["Quantity", String(r.quantity)],
    ["Condition", CONDITION_LABEL[r.condition]],
    ["Needed", NEEDED_BY_LABEL[r.neededBy]],
    ["Category", r.category.name],
  ];
  return (
    <article className="flex flex-col gap-6">
      <Board
        kind={r.kind === "WHOLESALE" ? "Wholesale" : "Retail"}
        where={place}
        title={r.title}
        budget={formatBudget(r)}
        offers={r.offerCount}
        status={STATUS_LABEL[r.status]}
      />
      <div className="flex flex-col gap-5">
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-line bg-line md:grid-cols-4">
          {facts.map(([k, v]) => (
            <div key={k} className="flex min-w-0 flex-col gap-0.5 bg-white px-4 py-3">
              <dt className="text-[13px] text-muted">{k}</dt>
              <dd className="break-words font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        {r.description ? <p className="max-w-[68ch] whitespace-pre-line break-words">{r.description}</p> : null}
        {r.photos.length > 0 ? (
          <ul className="flex snap-x gap-2.5 overflow-x-auto pb-1" aria-label="Photos">
            {r.photos.map((p, i) => (
              <li key={p.url} className="shrink-0 snap-start">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={`Photo ${i + 1} of ${r.title}`} className="size-40 rounded-card object-cover md:size-48" />
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">Posted by {r.buyerFirstName}</p>
          {hideShare ? null : (
            <a
              href={whatsappShareHref(r.title, shareUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClass("outline", "md", "w-full no-underline sm:w-auto")}
            >
              <Share2 size={18} aria-hidden="true" />
              Share on WhatsApp
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
