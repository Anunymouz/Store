import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Send } from "lucide-react";
import { gutter } from "@/components/AppShell";
import { RequestTile } from "@/components/RequestTile";
import { SellerNav } from "@/components/SellerNav";
import { buttonClass } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { requireSeller } from "@/lib/auth/guards";
import { FREE_DAILY_OFFER_CAP } from "@/lib/config";
import { getEntitlements } from "@/lib/entitlements";
import { listMatchingOpenRequests } from "@/lib/matching/match";
import { offersSentToday } from "@/lib/offers/service";

const PAGE_SIZE = 20;

export default function FeedPage({ searchParams }: PageProps<"/seller/feed">) {
  return (
    <main className={`${gutter} flex flex-col gap-6 pb-12 pt-3 lg:pt-5`}>
      <Suspense fallback={<FeedFallback />}>
        <Feed searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/** Tab row and board footprints while the feed loads. */
function FeedFallback() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-6">
      <div className="h-[70px] border-b border-line" />
      <div className="h-11 w-64 rounded-lg bg-surface" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-[150px] rounded-card bg-surface" />
        ))}
      </div>
    </div>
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
  const pageLink = buttonClass("outline", "md", "no-underline");

  return (
    <>
      <SellerNav current="feed" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-[28px] leading-tight tracking-[-0.03em] text-ink md:text-[34px]">Buyer requests for you</h1>
        {left !== null ? (
          <p
            className={`tabular inline-flex min-h-9 items-center gap-2 rounded-pill px-3.5 text-sm font-bold ${left === 0 ? "bg-ink text-white" : "bg-amber-tint text-ink"}`}
          >
            <Send size={16} aria-hidden="true" />
            Offers left today: {left}
          </p>
        ) : null}
      </div>
      {left === 0 ? (
        <Notice tone="alert" polite>
          You&apos;ve used your {FREE_DAILY_OFFER_CAP} free offers today. They reset at midnight.
        </Notice>
      ) : null}

      {requests.length > 0 ? (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {requests.map((r) => (
            <li key={r.id} className="min-w-0">
              <RequestTile request={r} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-start gap-3 rounded-card bg-surface p-5">
          <p className="text-muted">{page > 1 ? "No more requests." : "No open requests match what you sell right now."}</p>
          <Link href="/seller/coverage" className="flex min-h-11 items-center font-semibold">
            Change what you sell
          </Link>
        </div>
      )}

      {page > 1 || requests.length === PAGE_SIZE ? (
        <nav aria-label="Pages" className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          {page > 1 ? (
            <Link href={`/seller/feed?page=${page - 1}`} className={`${pageLink} justify-self-start`}>
              <ChevronLeft size={18} aria-hidden="true" />
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="tabular text-center text-sm text-muted">Page {page}</span>
          {requests.length === PAGE_SIZE ? (
            <Link href={`/seller/feed?page=${page + 1}`} className={`${pageLink} justify-self-end`}>
              Next
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </>
  );
}
