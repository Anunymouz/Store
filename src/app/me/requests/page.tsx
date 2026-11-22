import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/guards";
import { formatPesewas } from "@/lib/money";
import { listMyRequests } from "@/lib/requests/service";

export default function MyRequestsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6">
      <h1 className="mb-4 text-3xl font-bold text-teal">My requests</h1>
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
      <div className="flex flex-col items-start gap-3 rounded-xl bg-white p-4">
        <p className="text-muted">You haven&apos;t posted any requests yet.</p>
        <Link href="/requests/new" className="flex min-h-11 items-center rounded-lg bg-amber px-5 font-bold text-ink">
          Post a request
        </Link>
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {requests.map((r) => {
        const status = r.status === "OPEN" && r.expiresAt <= now ? "EXPIRED" : r.status;
        return (
          <li key={r.id}>
            <Link href={`/requests/${r.id}`} className="block rounded-xl bg-white p-3 shadow-sm">
              <p className="font-bold">{r.title}</p>
              <p className="text-sm text-muted">
                {status.charAt(0) + status.slice(1).toLowerCase()} · {r.offerCount} {r.offerCount === 1 ? "offer" : "offers"}
                {r.budgetMaxPesewas !== null ? ` · up to ${formatPesewas(r.budgetMaxPesewas)}` : ""}
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
