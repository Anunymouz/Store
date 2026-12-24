import type { Metadata } from "next";
import { lookup } from "@/lib/lookup";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { gutter } from "@/components/AppShell";
import { buttonClass } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { PriceTag } from "@/components/ui/PriceTag";
import { currentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { listOffersForRequest } from "@/lib/offers/service";
import { getPublicRequest } from "@/lib/requests/service";
import { buildRequestMetadata } from "./metadata";
import { OfferForm } from "./offer-form";
import { OwnerPanel } from "./owner-panel";
import { PostedPanel } from "./posted-panel";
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
    <main className={`${gutter} pb-12 pt-5 lg:pb-16 lg:pt-8`}>
      <div className="mx-auto w-full max-w-[960px]">
        <Suspense fallback={<HeroFallback />}>
          <RequestContent params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

/** The board's footprint while the request loads, so the page does not jump. */
function HeroFallback() {
  return <div aria-hidden="true" className="h-[188px] rounded-card bg-surface md:h-[232px]" />;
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
  const shareUrl = `${await baseUrl()}/requests/${id}`;
  // Straight after posting (the form redirects here with ?posted=1), until the first offer comes in.
  const justPosted = isOwner && isOpen && sp.posted === "1" && offers.length === 0;

  return (
    <div className="flex flex-col gap-10">
      {error ? <Notice tone="alert">{error}</Notice> : null}
      {justPosted ? <PostedPanel title={request.title} shareUrl={shareUrl} /> : null}
      <RequestSummary request={request} shareUrl={shareUrl} hideShare={justPosted} />
      {isOwner ? <OwnerPanel request={request} offers={offers} /> : null}
      {!user && isOpen ? (
        <section className="flex flex-col items-start gap-3 rounded-card bg-amber-tint p-5 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-[20px] text-ink">Do you sell this?</h2>
            <p className="text-sm text-muted">Sign in as a seller to send the buyer your price.</p>
          </div>
          <Link href={`/login?next=${encodeURIComponent(`/requests/${id}`)}`} className={buttonClass("ink", "md", "shrink-0 no-underline")}>
            Sign in to make an offer
          </Link>
        </section>
      ) : null}
      {canOffer && (myOffer || isOpen) ? (
        <section aria-label="Your offer" className="flex flex-col gap-5 rounded-card border border-line bg-white p-5 md:p-6">
          {offerNotice ? <Notice tone="status">{offerNotice}</Notice> : null}
          {myOffer ? (
            <>
              <div className="flex min-w-0 flex-col gap-2">
                <h2 className="flex flex-wrap items-baseline gap-x-2 font-display text-[20px] text-ink">
                  Your offer: <PriceTag pesewas={myOffer.pricePesewas} size="responsive" />
                </h2>
                <p className="break-words">{myOffer.note}</p>
                <p className="text-sm text-muted">Available: {myOffer.availability}</p>
                {myOffer.photos.length > 0 ? (
                  <ul className="flex gap-2 overflow-x-auto">
                    {myOffer.photos.map((p, i) => (
                      <li key={p.url} className="shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.url} alt={`Your offer photo ${i + 1}`} className="size-20 rounded-[10px] object-cover" />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              {isOpen ? (
                <div className="flex flex-col gap-4 border-t border-line pt-5">
                  <h3 className="font-display text-[18px] text-ink">Edit your offer</h3>
                  <OfferForm
                    requestId={id}
                    existing={{
                      id: myOffer.id,
                      price: String(myOffer.pricePesewas / 100),
                      note: myOffer.note,
                      availability: myOffer.availability,
                    }}
                  />
                </div>
              ) : null}
            </>
          ) : (
            <>
              <h2 className="font-display text-[24px] tracking-[-0.02em] text-ink">Make an offer</h2>
              <OfferForm requestId={id} />
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}
