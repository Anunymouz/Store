import Link from "next/link";
import { Suspense } from "react";
import { gutter } from "@/components/AppShell";
import { Board } from "@/components/ui/Board";
import { buttonClass } from "@/components/ui/Button";
import { requireUser } from "@/lib/auth/guards";
import { formatBudget } from "@/lib/requests/format";
import { listMyRequests } from "@/lib/requests/service";

const STATUS_LABEL = { FULFILLED: "Fulfilled", EXPIRED: "Expired", CLOSED: "Closed" } as const;

export default function MyRequestsPage() {
  return (
    <main className={`${gutter} flex flex-col gap-6 pb-12 pt-5 lg:pt-8`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-[30px] leading-tight tracking-[-0.03em] text-ink md:text-[38px]">My requests</h1>
        <Link href="/requests/new" className={buttonClass("amber", "md", "no-underline")}>
          Post a request
        </Link>
      </div>
      <Suspense fallback={null}>
        <MyRequests />
      </Suspense>
    </main>
  );
}

async function MyRequests() {
  const user = await requireUser("/me/requests");
  const requests = await listMyRequests(user.id);
  const now = new Date();
  if (requests.length === 0) {
    return (
      <p className="rounded-card bg-surface p-5 text-muted">
        You haven&apos;t posted any requests yet. Say what you need and sellers near you send offers.
      </p>
    );
  }
  return (
    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {requests.map((r) => {
        const status = r.status === "OPEN" && r.expiresAt <= now ? "EXPIRED" : r.status;
        return (
          <li key={r.id} className="min-w-0">
            <Board
              href={`/requests/${r.id}`}
              kind={r.kind === "WHOLESALE" ? "Wholesale" : "Retail"}
              where={[r.town?.name, r.region.name].filter(Boolean).join(", ")}
              title={r.title}
              budget={formatBudget(r)}
              offers={r.offerCount}
              status={status === "OPEN" ? undefined : STATUS_LABEL[status]}
            />
          </li>
        );
      })}
    </ul>
  );
}
