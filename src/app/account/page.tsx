import Link from "next/link";
import { Suspense } from "react";
import { Bell, ChevronRight, ClipboardList, LogOut, MapPin, Package, Store, UserRoundCheck } from "lucide-react";
import { logout } from "@/app/auth/actions";
import { gutter } from "@/components/AppShell";
import { Avatar } from "@/components/ui/Avatar";
import { Button, buttonClass } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { requireUser } from "@/lib/auth/guards";
import { lookup } from "@/lib/lookup";
import { addPhoneAction, signOutEverywhereAction } from "./actions";

const ROLE_LABEL = { BUYER: "Buyer", SELLER: "Seller", IMPORTER: "Importer" } as const;

const ERRORS: Record<string, string> = {
  invalid_phone: "Enter a Ghana mobile number, like 024 123 4567.",
  phone_taken: "That phone number is already used by another account.",
};

const sectionTitle = "font-display text-xl tracking-[-0.02em] text-ink";

export default function AccountPage({ searchParams }: PageProps<"/account">) {
  return (
    <main className={`${gutter} pb-12 pt-5 lg:pt-8`}>
      <div className="flex max-w-2xl flex-col gap-8">
        <h1 className="font-display text-[30px] leading-tight tracking-[-0.03em] text-ink md:text-[38px]">Account</h1>
        <Suspense fallback={<p className="text-muted">Loading…</p>}>
          <AccountContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

function Row({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="-mx-3 flex min-h-14 items-center gap-3 rounded-card px-3 font-semibold text-ink no-underline transition-colors hover:bg-surface">
        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface text-teal">
          {icon}
        </span>
        <span className="min-w-0 flex-1">{children}</span>
        <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-muted" />
      </Link>
    </li>
  );
}

async function AccountContent({ searchParams }: { searchParams: PageProps<"/account">["searchParams"] }) {
  const sp = await searchParams;
  const error = lookup(ERRORS, sp.error);
  const confirmEverywhere = sp.confirm === "signout-everywhere";
  const user = await requireUser("/account");
  const isSeller = user.roles.includes("SELLER") || user.roles.includes("IMPORTER");
  const name = user.name ?? "Not set";
  const roles = user.roles.map((r) => ROLE_LABEL[r]).join(", ") || "None yet";
  return (
    <>
      <section aria-label="Profile" className="flex flex-col gap-5">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={user.name ?? user.email ?? ""} size="lg" />
          <div className="flex min-w-0 flex-col">
            <p className="font-display truncate text-[22px] tracking-[-0.02em] text-ink">{name}</p>
            <p className="break-words text-muted">{user.email}</p>
          </div>
        </div>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-3 border-y border-line py-4">
          <dt className="text-muted">Phone</dt>
          <dd className="tabular font-semibold">{user.phone ?? "Not added"}</dd>
          <dt className="text-muted">Roles</dt>
          <dd className="font-semibold">{roles}</dd>
          <dt className="text-muted">Main role</dt>
          <dd className="font-semibold">{user.primaryRole ? ROLE_LABEL[user.primaryRole] : "Not chosen"}</dd>
        </dl>
      </section>

      {user.phone ? null : (
        <form action={addPhoneAction} className="flex flex-col gap-3">
          <Input
            id="phone"
            name="phone"
            label="Add phone number (optional)"
            hint="Only shared when you choose to, inside a chat."
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="024 123 4567"
            required
            error={error}
          />
          <Button type="submit" variant="outline" className="w-fit">
            Save phone number
          </Button>
        </form>
      )}

      <section aria-labelledby="account-links" className="flex flex-col gap-1">
        <h2 id="account-links" className={sectionTitle}>
          {isSeller ? "Buying and selling" : "Buying"}
        </h2>
        <nav aria-label="Account links">
          <ul className="flex flex-col divide-y divide-line">
            <Row href="/me/requests" icon={<ClipboardList size={18} />}>
              My requests
            </Row>
            {isSeller ? (
              <>
                <Row href="/seller/listings" icon={<Package size={18} />}>
                  My listings
                </Row>
                <Row href="/seller/coverage" icon={<MapPin size={18} />}>
                  Edit coverage
                </Row>
              </>
            ) : (
              <Row href="/seller/start" icon={<Store size={18} />}>
                Start selling
              </Row>
            )}
            <Row href="/notifications" icon={<Bell size={18} />}>
              Notifications
            </Row>
            {!user.primaryRole ? (
              <Row href="/account?auth=role&next=%2Faccount" icon={<UserRoundCheck size={18} />}>
                Finish setting up
              </Row>
            ) : null}
          </ul>
        </nav>
      </section>

      <section aria-labelledby="sign-out" className="flex flex-col gap-3 border-t border-line pt-6">
        <h2 id="sign-out" className={sectionTitle}>
          Sign out
        </h2>
        <form action={logout}>
          <Button type="submit" variant="outline">
            <LogOut size={18} aria-hidden="true" />
            Sign out
          </Button>
        </form>
        {confirmEverywhere ? (
          <form action={signOutEverywhereAction} className="flex flex-col gap-3 rounded-card border border-danger/40 bg-danger/5 p-4">
            <p className="font-semibold text-ink">
              Sign out everywhere? This ends every session on every phone and computer, including this one. Each device
              will need your password and an email code to sign in again.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="danger">
                Yes, sign out everywhere
              </Button>
              <Link href="/account" className={buttonClass("outline", "md", "no-underline")}>
                Cancel
              </Link>
            </div>
          </form>
        ) : (
          <div className="flex flex-col items-start gap-1.5">
            <Link href="/account?confirm=signout-everywhere#sign-out" className={buttonClass("danger-outline", "md", "no-underline")}>
              Sign out everywhere
            </Link>
            <p className="text-sm text-muted">Ends every session on every device, including this one.</p>
          </div>
        )}
      </section>
    </>
  );
}
