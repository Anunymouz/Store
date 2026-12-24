import Link from "next/link";
import { Suspense } from "react";
import {
  ClipboardList,
  House,
  MessageCircle,
  Plus,
  UserRound,
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { UnreadCount } from "@/components/UnreadCount";

const item =
  "flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold text-muted no-underline transition-colors hover:text-ink active:text-ink data-[on]:text-teal";

/** Phone and tablet bar (hidden from 1024px): four sections around the raised amber "Request" button. */
export function BottomNav() {
  return (
    <nav
      aria-label="Main"
      data-shell-nav
      className="fixed inset-x-0 bottom-0 z-30 flex h-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom))] items-end border-t border-line bg-white px-1 pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <NavLink href="/" className={item}>
        <House size={22} strokeWidth={1.9} aria-hidden="true" />
        Home
      </NavLink>
      <NavLink href="/me/requests" className={item}>
        <ClipboardList size={22} strokeWidth={1.9} aria-hidden="true" />
        My requests
      </NavLink>
      <Link
        href="/requests/new"
        data-request-nav
        className="font-display -mt-6 mb-1.5 flex size-16 shrink-0 flex-col items-center justify-center gap-0.5 rounded-full border-4 border-white bg-amber text-[11px] text-ink no-underline shadow-[0_6px_16px_rgba(15,46,42,0.22)] transition-[filter,transform] hover:brightness-95 motion-safe:active:scale-95"
      >
        <Plus size={22} strokeWidth={2.6} aria-hidden="true" />
        Request
      </Link>
      <NavLink href="/inbox" className={item}>
        <span className="relative flex">
          <MessageCircle size={22} strokeWidth={1.9} aria-hidden="true" />
          <Suspense fallback={null}>
            <UnreadCount className="absolute -right-3 -top-1.5" />
          </Suspense>
        </span>
        Inbox
      </NavLink>
      <NavLink href="/account" className={item}>
        <UserRound size={22} strokeWidth={1.9} aria-hidden="true" />
        Account
      </NavLink>
    </nav>
  );
}
