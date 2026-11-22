import { Button } from "@/components/Button";
import { formatPesewas } from "@/lib/money";
import type { OfferView } from "@/lib/offers/service";
import type { PublicRequestView } from "@/lib/requests/service";
import { chatWithSellerAction, closeRequestAction, markFulfilledAction, renewRequestAction } from "./actions";

/** Buyer-only: offers side by side plus lifecycle controls. Render only for the request's owner. */
export function OwnerPanel({ request, offers }: { request: PublicRequestView; offers: OfferView[] }) {
  const canRenew = request.status === "OPEN" || request.status === "EXPIRED";
  const isOpen = request.status === "OPEN";
  return (
    <section className="flex flex-col gap-4" aria-label="Your offers">
      <h2 className="text-xl font-bold text-teal">
        Offers ({offers.length})
      </h2>
      {offers.length === 0 ? (
        <p className="rounded-xl bg-white p-4 text-muted">No offers yet. Sellers in your area have been notified.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {offers.map((o) => (
            <li key={o.id} className="flex min-w-0 flex-col gap-2 rounded-xl bg-white p-3 shadow-sm">
              <p className="text-xl font-bold">{formatPesewas(o.pricePesewas)}</p>
              <p className="text-sm text-muted">{o.seller.name}</p>
              <p className="break-words">{o.note}</p>
              <p className="text-sm text-muted">Available: {o.availability}</p>
              {o.photos.length > 0 ? (
                <ul className="flex gap-1 overflow-x-auto">
                  {o.photos.map((p) => (
                    <li key={p.url} className="shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt="" className="h-20 w-20 rounded object-cover" />
                    </li>
                  ))}
                </ul>
              ) : null}
              <form action={chatWithSellerAction} className="mt-auto">
                <input type="hidden" name="requestId" value={request.id} />
                <input type="hidden" name="sellerId" value={o.seller.id} />
                <Button type="submit" className="w-full">
                  Chat
                </Button>
              </form>
            </li>
          ))}
        </ul>
      )}

      {isOpen ? (
        <form action={markFulfilledAction} className="flex flex-col gap-3 rounded-xl bg-white p-3 shadow-sm">
          <input type="hidden" name="requestId" value={request.id} />
          <h3 className="font-bold">Got what you needed?</h3>
          {offers.length > 0 ? (
            <div className="flex flex-col gap-1">
              <label htmlFor="offerId" className="text-sm">
                Which offer?
              </label>
              <select id="offerId" name="offerId" defaultValue="" className="min-h-11 rounded-lg border border-teal/40 bg-white px-3">
                <option value="">Found it elsewhere</option>
                {offers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.seller.name} at {formatPesewas(o.pricePesewas)}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div className="flex flex-col gap-1">
            <label htmlFor="price" className="text-sm">
              Price you paid (GH₵, optional)
            </label>
            <input id="price" name="price" inputMode="decimal" className="min-h-11 rounded-lg border border-teal/40 bg-white px-3" />
          </div>
          <Button type="submit" variant="accent">
            Mark fulfilled
          </Button>
        </form>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {canRenew ? (
          <form action={renewRequestAction}>
            <input type="hidden" name="requestId" value={request.id} />
            <Button type="submit" variant="ghost">
              Renew
            </Button>
          </form>
        ) : null}
        {isOpen || request.status === "EXPIRED" ? (
          <form action={closeRequestAction}>
            <input type="hidden" name="requestId" value={request.id} />
            <Button type="submit" variant="ghost">
              Close
            </Button>
          </form>
        ) : null}
      </div>
    </section>
  );
}
