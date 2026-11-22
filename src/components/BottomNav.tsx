import Link from "next/link";
import { Suspense } from "react";
import { UnreadCount } from "@/components/UnreadCount";

const item = "flex min-h-14 flex-1 flex-col items-center justify-center text-xs text-ink";

export function BottomNav() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 flex items-end border-t border-teal/20 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <Link href="/" className={item}>
        Home
      </Link>
      <Link href="/me/requests" className={item}>
        My requests
      </Link>
      <Link
        href="/requests/new"
        className="-mt-5 mb-1 flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full bg-amber text-xs font-bold text-ink shadow-lg"
      >
        <span className="text-2xl leading-none" aria-hidden="true">
          +
        </span>
        Request
      </Link>
      <Link href="/inbox" className={item}>
        <span className="flex items-center">
          Inbox
          <Suspense fallback={null}>
            <UnreadCount />
          </Suspense>
        </span>
      </Link>
      <Link href="/account" className={item}>
        Account
      </Link>
    </nav>
  );
}
