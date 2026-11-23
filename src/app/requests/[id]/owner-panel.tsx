import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PriceTag } from "@/components/ui/PriceTag";
import { Select } from "@/components/ui/Select";
import { formatPesewas } from "@/lib/money";
import type { OfferView } from "@/lib/offers/service";
import type { PublicRequestView } from "@/lib/requests/service";
import { chatWithSellerAction, closeRequestAction, markFulfilledAction, renewRequestAction } from "./actions";

/** Buyer-only: offers as cards side by side, then the lifecycle controls. Render only for the request's owner. */
export function OwnerPanel({ request, offers }: { request: PublicRequestView; offers: OfferView[] }) {
  const canRenew = request.status === "OPEN" || request.status === "EXPIRED";
  const isOpen = request.status === "OPEN";
  return (
    <>
      <section className="flex flex-col gap-4" aria-labelledby="offers-title">
        <h2 id="offers-title" className="font-display text-[24px] tracking-[-0.02em] text-ink">
          Offers <span className="tabular text-muted">({offers.length})</span>
        </h2>
        {offers.length === 0 ? (
          <p className="rounded-card bg-surface p-5 text-muted">No offers yet. Sellers in your area have been notified.</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {offers.map((o) => (
              <li key={o.id} className="flex min-w-0 flex-col gap-3 rounded-card border border-line bg-white p-4">
                <div className="flex flex-col gap-0.5">
                  <PriceTag pesewas={o.pricePesewas} size="phone" className="md:text-[24px]" />
                  <p className="text-sm font-semibold text-muted">{o.seller.name}</p>
                </div>
                <p className="break-words">{o.note}</p>
                <p className="text-sm text-muted">Available: {o.availability}</p>
                {o.photos.length > 0 ? (
                  <ul className="flex gap-2 overflow-x-auto">
                    {o.photos.map((p, i) => (
                      <li key={p.url} className="shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.url} alt={`Photo ${i + 1} from ${o.seller.name}`} className="size-20 rounded-[10px] object-cover" />
                      </li>
                    ))}
                  </ul>
                ) : null}
                <form action={chatWithSellerAction} className="mt-auto pt-1">
                  <input type="hidden" name="requestId" value={request.id} />
                  <input type="hidden" name="sellerId" value={o.seller.id} />
                  <Button type="submit" className="w-full">
                    <MessageCircle size={18} aria-hidden="true" />
                    Chat
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Manage your request" className="flex flex-col gap-4">
        {isOpen ? (
          <form action={markFulfilledAction} className="flex flex-col gap-4 rounded-card bg-surface p-5">
            <input type="hidden" name="requestId" value={request.id} />
            <h2 className="font-display text-[20px] text-ink">Got what you needed?</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {offers.length > 0 ? (
                <Select label="Which offer?" id="offerId" name="offerId" defaultValue="">
                  <option value="">Found it elsewhere</option>
                  {offers.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.seller.name} at {formatPesewas(o.pricePesewas)}
                    </option>
                  ))}
                </Select>
              ) : null}
              <Input label="Price you paid (GH₵, optional)" id="price" name="price" inputMode="decimal" />
            </div>
            <Button type="submit" variant="amber" className="self-start">
              Mark fulfilled
            </Button>
          </form>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {canRenew ? (
            <form action={renewRequestAction}>
              <input type="hidden" name="requestId" value={request.id} />
              <Button type="submit" variant="outline">
                Renew
              </Button>
            </form>
          ) : null}
          {isOpen || request.status === "EXPIRED" ? (
            <form action={closeRequestAction}>
              <input type="hidden" name="requestId" value={request.id} />
              <Button type="submit" variant="outline">
                Close
              </Button>
            </form>
          ) : null}
        </div>
      </section>
    </>
  );
}
