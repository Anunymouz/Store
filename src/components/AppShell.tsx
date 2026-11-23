import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { AuthLinks, AuthLinksFallback, headerLink } from "@/components/AuthLinks";
import { BottomNav } from "@/components/BottomNav";
import { CategoryTabs } from "@/components/CategoryTabs";
import { Footer } from "@/components/Footer";
import { Logo } from "@/components/Logo";
import { SearchPill } from "@/components/SearchPill";
import { prisma } from "@/lib/db";
import { listRegions } from "@/lib/regions";

/** The shell's horizontal margins; page content uses the same so it lines up with the header and pill. */
export const gutter = "mx-auto w-full max-w-[1440px] px-4 md:px-8 lg:px-20";

/**
 * The frame every page sits in. White header (logo · Sell · Sign in/Account · amber "Post a request"),
 * the What · Where · Budget pill on its own row, icon category tabs on the browse pages, and the
 * phone/tablet bottom bar.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-line bg-white">
        <div className={`${gutter} flex h-16 items-center justify-between gap-3 lg:h-20`}>
          <Logo />
          <nav aria-label="Account" className="flex items-center gap-1 lg:gap-2">
            <Link href="/listings/new" className={`${headerLink} hidden md:flex`}>
              Sell
            </Link>
            <Suspense fallback={<AuthLinksFallback />}>
              <AuthLinks />
            </Suspense>
            <Link
              href="/requests/new"
              className="font-display ml-1 hidden h-12 items-center rounded-pill bg-amber px-5 text-base text-ink no-underline transition-[filter,transform] hover:brightness-95 motion-safe:active:scale-[0.97] lg:flex"
            >
              Post a request
            </Link>
          </nav>
        </div>
      </header>
      <Suspense fallback={<SearchRowFallback />}>
        <SearchRow />
      </Suspense>
      {children}
      <Footer />
      <BottomNav />
    </>
  );
}

async function SearchRow() {
  await connection();
  const [regions, categories] = await Promise.all([
    listRegions(),
    prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, slug: true, name: true },
    }),
  ]);
  return (
    <>
      <div className={`${gutter} pb-2 pt-3 md:pt-4`}>
        <SearchPill regions={regions.map(({ slug, name }) => ({ slug, name }))} />
      </div>
      <CategoryTabs categories={categories} />
    </>
  );
}

/** Same footprint as the pill while regions load, so the page does not jump. */
function SearchRowFallback() {
  return (
    <div className={`${gutter} pb-2 pt-3 md:pt-4`} aria-hidden="true">
      <div className="h-14 w-full rounded-pill border border-line bg-white md:mx-auto md:h-[66px] md:max-w-[860px]" />
    </div>
  );
}
