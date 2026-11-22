import Link from "next/link";
import type { PublicRequestView } from "@/lib/requests/service";
import { formatBudget } from "@/lib/requests/format";

export function RequestTile({ request }: { request: PublicRequestView }) {
  const place = [request.town?.name, request.region.name].filter(Boolean).join(", ");
  const budget = formatBudget(request);
  return (
    <Link href={`/requests/${request.id}`} className="block min-w-0 rounded-xl bg-white p-3 shadow-sm">
      <p className="line-clamp-2 font-bold">{request.title}</p>
      <p className="truncate text-sm text-muted">
        {budget ? `${budget} · ` : ""}
        {place}
      </p>
      <p className="text-xs text-muted">
        {request.offerCount} {request.offerCount === 1 ? "offer" : "offers"}
      </p>
    </Link>
  );
}
