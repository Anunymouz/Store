import type { PublicRequestView } from "@/lib/requests/service";
import { formatBudget } from "@/lib/requests/format";
import { Board } from "@/components/ui/Board";

export function RequestTile({ request }: { request: PublicRequestView }) {
  const place = [request.town?.name, request.region.name].filter(Boolean).join(", ");
  return (
    <Board
      href={`/requests/${request.id}`}
      kind={request.kind === "WHOLESALE" ? "Wholesale" : "Retail"}
      where={place}
      title={request.title}
      budget={formatBudget(request)}
      offers={request.offerCount}
    />
  );
}
