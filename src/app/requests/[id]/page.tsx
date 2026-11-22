import type { Metadata } from "next";
import { lookup } from "@/lib/lookup";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { currentUser } from "@/lib/auth/session";
import { formatPesewas } from "@/lib/money";
import { prisma } from "@/lib/db";
import { listOffersForRequest } from "@/lib/offers/service";
import { getPublicRequest } from "@/lib/requests/service";
import { buildRequestMetadata } from "./metadata";
import { OfferForm } from "./offer-form";
import { OwnerPanel } from "./owner-panel";
import { RequestSummary } from "./request-summary";

const ERRORS: Record<string, string> = {
  forbidden: "You can't do that on this request.",
  not_found: "That request or offer no longer exists.",
  invalid_state: "That isn't possible for a request in this state.",
  invalid_offer: "That offer doesn't belong to this request.",
  invalid: "Something was wrong with that. Please try again.",
  invalid_price: "That price is too large. Please check it and try again.",
  bad_price: "We couldn't read that price. Try something like 3000 or 3k.",
};

export async function generateMetadata({ params }: PageProps<"/requests/[id]">): Promise<Metadata> {
  await connection();
  const request = await getPublicRequest((await params).id);
  return request ? buildRequestMetadata(request) : { title: "Request not found | Needam" };
}

export default function RequestPage({ params, searchParams }: PageProps<"/requests/[id]">) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <RequestContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function baseUrl(): Promise<string> {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${h.get("x-forwarded-proto") ?? "http"}://${host}`;
}

async function RequestContent({
  params,
  searchParams,
}: {
  params: PageProps<"/requests/[id]">["params"];
  searchParams: PageProps<"/requests/[id]">["searchParams"];
}) {
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  const request = await getPublicRequest(id);
  if (!request) notFound();

  const user = await currentUser();
  // The buyer id is read only to decide ownership; it is never rendered.
  const owner = user ? await prisma.request.findUnique({ where: { id }, select: { buyerId: true } }) : null;
  const isOwner = Boolean(user && owner && owner.buyerId === user.id);
  const offers = isOwner && user ? await listOffersForRequest(id, user.id) : [];
  const isSeller = Boolean(user && (user.roles.includes("SELLER") || user.roles.includes("IMPORTER")));
  const canOffer = !isOwner && isSeller;
  // For a non-owner this returns only their own offer.
  const myOffer = canOffer && user ? (await listOffersForRequest(id, user.id))[0] : undefined;
  const isOpen = request.status === "OPEN";
  const offerNotice = sp.offer === "sent" ? "Offer sent. The buyer has been notified." : sp.offer === "updated" ? "Offer updated." : undefined;
  const error = lookup(ERRORS, sp.error);

  return (
    <div className="flex flex-col gap-6">
      {error ? (
        <p role="alert" className="rounded-lg bg-white p-3 font-bold text-ink ring-2 ring-amber">
          {error}
        </p>
      ) : null}
      <RequestSummary request={request} shareUrl={`${await baseUrl()}/requests/${id}`} />
      {isOwner ? <OwnerPanel request={request} offers={offers} /> : null}
      {!user && isOpen ? (
        <p className="rounded-xl bg-white p-4">
          Do you sell this?{" "}
          <Link href={`/login?next=${encodeURIComponent(`/requests/${id}`)}`} className="font-bold text-teal underline">
            Sign in to make an offer
          </Link>
        </p>
      ) : null}
      {canOffer && (myOffer || isOpen) ? (
        <section aria-label="Your offer" className="flex flex-col gap-4 rounded-2xl bg-white p-4 shadow-sm">
          {offerNotice ? (
            <p role="status" className="rounded-lg bg-mint p-3 font-bold">
              {offerNotice}
            </p>
          ) : null}
          {myOffer ? (
            <>
              <div className="flex min-w-0 flex-col gap-1">
                <h2 className="text-xl font-bold text-teal">Your offer: {formatPesewas(myOffer.pricePesewas)}</h2>
                <p className="break-words">{myOffer.note}</p>
                <p className="text-sm text-muted">Available: {myOffer.availability}</p>
                {myOffer.photos.length > 0 ? (
                  <ul className="flex gap-1 overflow-x-auto">
                    {myOffer.photos.map((p) => (
                      <li key={p.url} className="shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.url} alt="" className="h-20 w-20 rounded object-cover" />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              {isOpen ? (
                <>
                  <h3 className="font-bold">Edit your offer</h3>
                  <OfferForm
                    requestId={id}
                    existing={{
                      id: myOffer.id,
                      price: String(myOffer.pricePesewas / 100),
                      note: myOffer.note,
                      availability: myOffer.availability,
                    }}
                  />
                </>
              ) : null}
            </>
          ) : (
            <>
              <h2 className="text-xl font-bold text-teal">Make an offer</h2>
              <OfferForm requestId={id} />
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}
