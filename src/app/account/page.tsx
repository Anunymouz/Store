import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/auth/actions";
import { Button } from "@/components/Button";
import { requireUser } from "@/lib/auth/guards";
import { lookup } from "@/lib/lookup";
import { addPhoneAction, signOutEverywhereAction } from "./actions";

const ROLE_LABEL = { BUYER: "Buyer", SELLER: "Seller", IMPORTER: "Importer" } as const;
const linkClass = "flex min-h-11 items-center rounded-lg bg-white px-4 font-bold text-teal shadow-sm";

const ERRORS: Record<string, string> = {
  invalid_phone: "Enter a Ghana mobile number, like 024 123 4567.",
  phone_taken: "That phone number is already used by another account.",
};

export default function AccountPage({ searchParams }: PageProps<"/account">) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-6">
      <h1 className="text-3xl font-bold text-teal">Account</h1>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <AccountContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function AccountContent({ searchParams }: { searchParams: PageProps<"/account">["searchParams"] }) {
  const sp = await searchParams;
  const error = lookup(ERRORS, sp.error);
  const user = await requireUser("/account");
  const isSeller = user.roles.includes("SELLER") || user.roles.includes("IMPORTER");
  return (
    <>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 rounded-xl bg-white p-4 shadow-sm">
        <dt className="text-muted">Email</dt>
        <dd className="break-words font-bold">{user.email}</dd>
        <dt className="text-muted">Name</dt>
        <dd className="break-words font-bold">{user.name ?? "Not set"}</dd>
        <dt className="text-muted">Phone</dt>
        <dd className="font-bold">{user.phone ?? "Not added"}</dd>
        <dt className="text-muted">Roles</dt>
        <dd className="font-bold">{user.roles.map((r) => ROLE_LABEL[r]).join(", ") || "None yet"}</dd>
        <dt className="text-muted">Main role</dt>
        <dd className="font-bold">{user.primaryRole ? ROLE_LABEL[user.primaryRole] : "Not chosen"}</dd>
      </dl>
      {user.phone ? null : (
        <form action={addPhoneAction} className="flex flex-col gap-2 rounded-xl bg-white p-4 shadow-sm">
          <label htmlFor="phone" className="font-bold">
            Add phone number (optional)
          </label>
          {error ? (
            <p role="alert" className="font-bold">
              {error}
            </p>
          ) : null}
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="024 123 4567"
            required
            className="min-h-11 rounded-lg border border-teal/40 bg-white px-3"
          />
          <Button type="submit" variant="ghost">
            Save phone number
          </Button>
        </form>
      )}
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
          <Link href="/account?auth=role&next=%2Faccount" className={linkClass}>
            Finish setting up
          </Link>
        ) : null}
      </nav>
      <form action={logout}>
        <Button type="submit" variant="ghost" className="w-full">
          Log out
        </Button>
      </form>
      <form action={signOutEverywhereAction}>
        <Button type="submit" variant="ghost" className="w-full">
          Sign out everywhere
        </Button>
      </form>
    </>
  );
}
