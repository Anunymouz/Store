import { CONDITION_LABEL, NEEDED_BY_LABEL, formatBudget } from "@/lib/requests/format";
import type { PublicRequestView } from "@/lib/requests/service";

const STATUS_LABEL = { OPEN: "Open", FULFILLED: "Fulfilled", EXPIRED: "Expired", CLOSED: "Closed" } as const;

/** Public, shareable view of a request. Takes only the public view, never buyer identity. */
export function RequestSummary({ request: r, shareUrl }: { request: PublicRequestView; shareUrl: string }) {
  const place = [r.town?.name, r.region.name].filter(Boolean).join(", ");
  const budget = formatBudget(r);
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${r.title} ${shareUrl}`)}`;
  const facts: [string, string][] = [
    ["Budget", budget ?? "Not stated"],
    ["Quantity", `${r.quantity} (${r.kind === "WHOLESALE" ? "wholesale" : "retail"})`],
    ["Condition", CONDITION_LABEL[r.condition]],
    ["Needed", NEEDED_BY_LABEL[r.neededBy]],
    ["Where", place],
    ["Category", r.category.name],
  ];
  return (
    <article className="flex flex-col gap-4 rounded-2xl bg-white p-4 shadow-sm">
      <header className="flex flex-col gap-2">
        <span
          className={`w-fit rounded-full px-3 py-1 text-sm font-bold ${r.status === "OPEN" ? "bg-teal text-white" : "bg-ink/10 text-ink"}`}
        >
          {STATUS_LABEL[r.status]}
        </span>
        <h1 className="text-2xl font-bold text-teal">{r.title}</h1>
        <p className="text-sm text-muted">
          Posted by {r.buyerFirstName} · {r.offerCount} {r.offerCount === 1 ? "offer" : "offers"}
        </p>
      </header>
      {r.photos.length > 0 ? (
        <ul className="flex gap-2 overflow-x-auto">
          {r.photos.map((p) => (
            <li key={p.url} className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" className="h-40 w-40 rounded-lg object-cover" />
            </li>
          ))}
        </ul>
      ) : null}
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
        {facts.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-xs text-muted">{k}</dt>
            <dd className="font-bold">{v}</dd>
          </div>
        ))}
      </dl>
      {r.description ? <p className="whitespace-pre-line">{r.description}</p> : null}
      <a
        href={whatsapp}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-11 w-full items-center justify-center rounded-lg bg-teal px-5 font-bold text-white sm:w-fit"
      >
        Share on WhatsApp
      </a>
    </article>
  );
}
