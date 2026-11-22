import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/login/actions";
import { Button } from "@/components/Button";
import { requireUser } from "@/lib/auth/guards";

const ROLE_LABEL = { BUYER: "Buyer", SELLER: "Seller", IMPORTER: "Importer" } as const;
const linkClass = "flex min-h-11 items-center rounded-lg bg-white px-4 font-bold text-teal shadow-sm";

export default function AccountPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-6">
      <h1 className="text-3xl font-bold text-teal">Account</h1>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <AccountContent />
      </Suspense>
    </main>
  );
}

async function AccountContent() {
  const user = await requireUser("/account");
  const isSeller = user.roles.includes("SELLER") || user.roles.includes("IMPORTER");
  return (
    <>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 rounded-xl bg-white p-4 shadow-sm">
        <dt className="text-muted">Name</dt>
        <dd className="break-words font-bold">{user.name ?? "Not set"}</dd>
        <dt className="text-muted">Phone</dt>
        <dd className="font-bold">{user.phone}</dd>
        <dt className="text-muted">Roles</dt>
        <dd className="font-bold">{user.roles.map((r) => ROLE_LABEL[r]).join(", ") || "None yet"}</dd>
        <dt className="text-muted">Main role</dt>
        <dd className="font-bold">{user.primaryRole ? ROLE_LABEL[user.primaryRole] : "Not chosen"}</dd>
      </dl>
      <nav aria-label="Account links" className="flex flex-col gap-2">
        {isSeller ? (
          <>
            <Link href="/seller/coverage" className={linkClass}>
              Edit coverage
            </Link>
            <Link href="/seller/listings" className={linkClass}>
              My listings
            </Link>
          </>
        ) : (
          <Link href="/me/requests" className={linkClass}>
            My requests
          </Link>
        )}
        <Link href="/notifications" className={linkClass}>
          Notifications
        </Link>
        {!user.primaryRole ? (
          <Link href="/onboarding" className={linkClass}>
            Finish setting up
          </Link>
        ) : null}
      </nav>
      <form action={logout}>
        <Button type="submit" variant="ghost" className="w-full">
          Log out
        </Button>
      </form>
    </>
  );
}
