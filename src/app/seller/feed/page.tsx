import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { RequestTile } from "@/components/RequestTile";
import { SellerNav } from "@/components/SellerNav";
import { requireSeller } from "@/lib/auth/guards";
import { FREE_DAILY_OFFER_CAP } from "@/lib/config";
import { getEntitlements } from "@/lib/entitlements";
import { listMatchingOpenRequests } from "@/lib/matching/match";
import { offersSentToday } from "@/lib/offers/service";

const PAGE_SIZE = 20;

export default function FeedPage({ searchParams }: PageProps<"/seller/feed">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Feed searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Feed({ searchParams }: { searchParams: PageProps<"/seller/feed">["searchParams"] }) {
  await connection();
  const user = await requireSeller("/seller/feed");
  const sp = await searchParams;
  const n = typeof sp.page === "string" ? Math.floor(Number(sp.page)) : 1;
  const page = Number.isFinite(n) ? Math.min(1000, Math.max(1, n)) : 1;
  const now = new Date();
  const [requests, { dailyOfferCap }, sent] = await Promise.all([
    listMatchingOpenRequests(user.id, { page }, now),
    getEntitlements(user.id, now),
    offersSentToday(user.id, now),
  ]);
  // Subscribers have no cap, so there is nothing to count down.
  const left = dailyOfferCap === null ? null : Math.max(0, dailyOfferCap - sent);

  return (
    <>
      <SellerNav current="feed" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-teal">Buyer requests for you</h1>
        {left !== null ? (
          <p className="rounded-full bg-white px-3 py-1 text-sm font-bold shadow-sm">
            Offers left today: {left}
          </p>
        ) : null}
      </div>
      {left === 0 ? (
        <p className="rounded-lg bg-white p-3 ring-2 ring-amber">
          You&apos;ve used your {FREE_DAILY_OFFER_CAP} free offers today. They reset at midnight.
        </p>
      ) : null}

      {requests.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {requests.map((r) => (
            <li key={r.id}>
              <RequestTile request={r} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl bg-white p-4 text-muted">
          {page > 1 ? "No more requests." : "No open requests match what you sell right now."}{" "}
          <Link href="/seller/coverage" className="font-bold text-teal underline">
            Change what you sell
          </Link>
        </p>
      )}

      {page > 1 || requests.length === PAGE_SIZE ? (
        <div className="flex items-center justify-between">
          {page > 1 ? (
            <Link href={`/seller/feed?page=${page - 1}`} className="flex min-h-11 items-center px-3 font-bold text-teal">
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted">Page {page}</span>
          {requests.length === PAGE_SIZE ? (
            <Link href={`/seller/feed?page=${page + 1}`} className="flex min-h-11 items-center px-3 font-bold text-teal">
              Next
            </Link>
          ) : (
            <span />
          )}
        </div>
      ) : null}
    </>
  );
}
