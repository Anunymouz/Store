import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { currentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { listOffersForRequest } from "@/lib/offers/service";
import { getPublicRequest } from "@/lib/requests/service";
import { buildRequestMetadata } from "./metadata";
import { OwnerPanel } from "./owner-panel";
import { RequestSummary } from "./request-summary";

const ERRORS: Record<string, string> = {
  forbidden: "You can't do that on this request.",
  not_found: "That request or offer no longer exists.",
  invalid_state: "That isn't possible for a request in this state.",
  invalid_offer: "That offer doesn't belong to this request.",
  invalid: "Something was wrong with that. Please try again.",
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
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;

  return (
    <div className="flex flex-col gap-6">
      {error ? (
        <p role="alert" className="rounded-lg bg-white p-3 font-bold text-ink ring-2 ring-amber">
          {error}
        </p>
      ) : null}
      <RequestSummary request={request} shareUrl={`${await baseUrl()}/requests/${id}`} />
      {isOwner ? <OwnerPanel request={request} offers={offers} /> : null}
    </div>
  );
}
