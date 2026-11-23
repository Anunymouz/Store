import Link from "next/link";
import { Suspense } from "react";
import { AuthLinks, AuthLinksFallback } from "@/components/AuthLinks";
import { BottomNav } from "@/components/BottomNav";
import { Logo } from "@/components/Logo";
import { SearchBox } from "@/components/SearchBox";
import { UnreadCount } from "@/components/UnreadCount";

const navLink = "flex min-h-11 items-center rounded px-2 text-white hover:underline";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="on-dark sticky top-0 z-20 bg-teal">
        {/* Mobile / tablet: compact */}
        <div className="flex items-center gap-3 px-4 py-2 lg:hidden">
          <Logo />
          <SearchBox className="flex-1" />
        </div>
        {/* Desktop */}
        <div className="mx-auto hidden max-w-7xl items-center gap-4 px-6 py-2 lg:flex">
          <Logo />
          <SearchBox className="flex-1" />
          <Link
            href="/requests/new"
            className="flex min-h-11 items-center rounded-lg bg-amber px-4 font-bold text-ink"
          >
            Post a request
          </Link>
          <Link href="/listings/new" className={navLink}>
            Sell
          </Link>
          <Link href="/inbox" className={navLink}>
            Inbox
            <Suspense fallback={null}>
              <UnreadCount />
            </Suspense>
          </Link>
          <Suspense fallback={<AuthLinksFallback />}>
            <AuthLinks />
          </Suspense>
        </div>
      </header>
      <div className="pb-24 lg:pb-0">{children}</div>
      <BottomNav />
    </>
  );
}
